import { filterGroupSchema, type FilterGroup } from "@/lib/filters/types";

const toBase64Url = (input: string): string => {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const base64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(input, "utf8").toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const fromBase64Url = (input: string): string => {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  if (typeof atob === "function") {
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(padded, "base64").toString("utf8");
};

/** Serialises a filter tree for a URL query parameter. */
export function encodeFilter(filter: FilterGroup | null | undefined): string | null {
  if (!filter || filter.rules.length === 0) return null;
  return toBase64Url(JSON.stringify(filter));
}

/** Parses a filter tree back out of a URL query parameter, ignoring bad input. */
export function decodeFilter(value: string | null | undefined): FilterGroup | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(value)) as unknown;
    const result = filterGroupSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
