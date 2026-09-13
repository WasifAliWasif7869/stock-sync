import { lookup as dnsLookup } from "node:dns/promises";
import { request as httpRequest, type IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { ValidationError } from "@/lib/http/errors";
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/storage";

const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 10_000;

// Node's http.request sends no User-Agent of its own and many CDNs reject that.
const USER_AGENT = "StockSync/1.0 (image import)";

type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

export interface RemoteImage {
  buffer: Buffer;
  contentType: AllowedImageType;
  fileName: string;
}

interface PinnedAddress {
  address: string;
  family: number;
}

const tooLarge = () =>
  new ValidationError(
    `That image is too large. The limit is ${Math.round(MAX_IMAGE_BYTES / 1024 / 1024)}MB.`,
  );

const unreachable = () =>
  new ValidationError("That address cannot be reached from the server.");

const undownloadable = () => new ValidationError("That image could not be downloaded.");

function isPrivateIpv4(address: string): boolean {
  const parts = address.split(".").map(Number);
  const a = parts[0];
  const b = parts[1];
  if (a === undefined || b === undefined || Number.isNaN(a) || Number.isNaN(b)) {
    return true;
  }
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && (b === 0 || b === 168)) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function parseHextets(part: string): number[] | null {
  if (!part) return [];
  const groups: number[] = [];
  for (const token of part.split(":")) {
    if (token.includes(".")) {
      const octets = token.split(".").map(Number);
      if (octets.length !== 4) return null;
      if (octets.some((o) => !Number.isInteger(o) || o < 0 || o > 255)) return null;
      const [a = 0, b = 0, c = 0, d = 0] = octets;
      groups.push(((a << 8) | b) >>> 0, ((c << 8) | d) >>> 0);
      continue;
    }
    if (!/^[0-9a-f]{1,4}$/.test(token)) return null;
    groups.push(Number.parseInt(token, 16));
  }
  return groups;
}

function expandIpv6(address: string): number[] | null {
  const plain = address.toLowerCase().split("%")[0] ?? "";
  const sides = plain.split("::");
  if (sides.length > 2) return null;

  const head = parseHextets(sides[0] ?? "");
  const tail = sides.length === 2 ? parseHextets(sides[1] ?? "") : [];
  if (!head || !tail) return null;

  if (sides.length === 1) return head.length === 8 ? head : null;

  const fill = 8 - head.length - tail.length;
  if (fill < 0) return null;
  return [...head, ...Array<number>(fill).fill(0), ...tail];
}

function isPrivateIpv6(address: string): boolean {
  const groups = expandIpv6(address);
  if (!groups) return true;

  if (groups.every((group) => group === 0)) return true;
  if (groups.slice(0, 7).every((group) => group === 0) && groups[7] === 1) return true;

  const embedsIpv4 =
    groups.slice(0, 5).every((group) => group === 0) &&
    (groups[5] === 0xffff || groups[5] === 0);
  if (embedsIpv4) {
    const high = groups[6] ?? 0;
    const low = groups[7] ?? 0;
    return isPrivateIpv4(
      `${(high >> 8) & 0xff}.${high & 0xff}.${(low >> 8) & 0xff}.${low & 0xff}`,
    );
  }

  const first = groups[0] ?? 0;
  if ((first & 0xfe00) === 0xfc00) return true;
  if ((first & 0xffc0) === 0xfe80) return true;
  if ((first & 0xff00) === 0xff00) return true;
  return false;
}

const isBlockedAddress = (address: string): boolean =>
  isIP(address) === 6 ? isPrivateIpv6(address) : isPrivateIpv4(address);

const stripBrackets = (hostname: string) => hostname.replace(/^\[|\]$/g, "");

/**
 * Resolves the host once and returns the address the request will be pinned to.
 * Every address the resolver returns must be public, so a name that answers with
 * both a public and a private record is refused outright.
 */
async function resolvePublicAddress(hostname: string): Promise<PinnedAddress> {
  if (!hostname) throw unreachable();

  const literal = isIP(hostname);
  if (literal) {
    if (isBlockedAddress(hostname)) throw unreachable();
    return { address: hostname, family: literal };
  }

  const records = await dnsLookup(hostname, { all: true }).catch(() => []);
  if (records.length === 0) {
    throw new ValidationError("That host could not be resolved.");
  }
  for (const record of records) {
    if (isBlockedAddress(record.address)) throw unreachable();
  }

  const first = records[0];
  if (!first) throw new ValidationError("That host could not be resolved.");
  return { address: first.address, family: first.family };
}

/**
 * Connects to the already-validated IP instead of resolving the name again, so a
 * resolver that answers differently the second time cannot redirect the request
 * at the private network. The hostname still drives the Host header and TLS SNI.
 */
function pinnedLookup({ address, family }: PinnedAddress): LookupFunction {
  return (_hostname, options, callback) => {
    if (options.all === true) {
      callback(null, [{ address, family }]);
      return;
    }
    callback(null, address, family);
  };
}

function requestPinned(target: URL, pinned: PinnedAddress): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const send = target.protocol === "https:" ? httpsRequest : httpRequest;

    const outbound = send(
      target,
      {
        method: "GET",
        lookup: pinnedLookup(pinned),
        timeout: FETCH_TIMEOUT_MS,
        headers: {
          accept: ALLOWED_IMAGE_TYPES.join(","),
          "accept-encoding": "identity",
          "user-agent": USER_AGENT,
        },
      },
      resolve,
    );

    outbound.on("timeout", () => outbound.destroy(new Error("timeout")));
    outbound.on("error", () => reject(undownloadable()));
    outbound.end();
  });
}

function readCapped(message: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    message.on("data", (chunk: Buffer) => {
      total += chunk.byteLength;
      if (total > MAX_IMAGE_BYTES) {
        message.destroy();
        reject(tooLarge());
        return;
      }
      chunks.push(chunk);
    });
    message.on("end", () => resolve(Buffer.concat(chunks)));
    message.on("error", () => reject(undownloadable()));
  });
}

function sniffImageType(buffer: Buffer): AllowedImageType | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.readUInt32BE(0) === 0x89504e47) return "image/png";
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  if (buffer.toString("ascii", 4, 8) === "ftyp") {
    const brand = buffer.toString("ascii", 8, 12);
    if (brand === "avif" || brand === "avis") return "image/avif";
  }
  return null;
}

function fileNameFor(source: URL, contentType: AllowedImageType): string {
  const last = source.pathname.split("/").filter(Boolean).pop();
  if (last) return decodeURIComponent(last);
  return `image.${contentType.split("/")[1] ?? "jpg"}`;
}

export async function fetchRemoteImage(input: string): Promise<RemoteImage> {
  let target: URL;
  try {
    target = new URL(input);
  } catch {
    throw new ValidationError("Enter a valid image URL.");
  }

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (target.protocol !== "http:" && target.protocol !== "https:") {
      throw new ValidationError("Only http and https image URLs are supported.");
    }

    const pinned = await resolvePublicAddress(stripBrackets(target.hostname));
    const message = await requestPinned(target, pinned);
    const status = message.statusCode ?? 0;

    if (status >= 300 && status < 400) {
      const location = message.headers.location;
      message.resume();
      if (!location) throw undownloadable();
      target = new URL(location, target);
      continue;
    }

    if (status < 200 || status > 299) {
      message.resume();
      throw new ValidationError(`The image URL returned ${status}.`);
    }

    const declared = (message.headers["content-type"] ?? "")
      .split(";")[0]
      ?.trim()
      .toLowerCase();
    if (!ALLOWED_IMAGE_TYPES.includes(declared as AllowedImageType)) {
      message.resume();
      throw new ValidationError(
        `That URL is not an image. Allowed: ${ALLOWED_IMAGE_TYPES.join(", ")}.`,
      );
    }

    const length = Number(message.headers["content-length"]);
    if (Number.isFinite(length) && length > MAX_IMAGE_BYTES) {
      message.resume();
      throw tooLarge();
    }

    const buffer = await readCapped(message);
    const contentType = sniffImageType(buffer);
    if (!contentType) {
      throw new ValidationError("That file is not a supported image.");
    }

    return { buffer, contentType, fileName: fileNameFor(target, contentType) };
  }

  throw new ValidationError("That image URL redirects too many times.");
}
