import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "@/lib/env";
import { AppError } from "@/lib/http/errors";
import type {
  ListedObject,
  SignedUpload,
  SignedUploadInput,
  StorageService,
  StoredObject,
  StoredObjectBody,
  UploadInput,
} from "@/lib/storage/types";

let client: S3Client | null = null;

function getClient(): S3Client {
  if (client) return client;
  const { accountId, accessKeyId, secretAccessKey, endpoint } = env.storage;
  if (!accessKeyId || !secretAccessKey || (!accountId && !endpoint)) {
    throw new AppError(
      "Object storage is not configured. Set the R2_* environment variables.",
      503,
      "storage_unconfigured",
    );
  }
  client = new S3Client({
    region: "auto",
    endpoint: endpoint ?? `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
  return client;
}

function bucket(): string {
  const name = env.storage.bucket;
  if (!name) {
    throw new AppError(
      "Object storage bucket is not configured (R2_BUCKET_NAME).",
      503,
      "storage_unconfigured",
    );
  }
  return name;
}

export const r2Storage: StorageService = {
  name: "r2",

  async upload({
    key,
    body,
    contentType,
    cacheControl,
  }: UploadInput): Promise<StoredObject> {
    await getClient().send(
      new PutObjectCommand({
        Bucket: bucket(),
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: cacheControl ?? "public, max-age=31536000, immutable",
      }),
    );
    return {
      key,
      url: r2Storage.getUrl(key) as string,
      size: body.byteLength,
      mimeType: contentType,
    };
  },

  async delete(key: string): Promise<void> {
    if (!key) return;
    await getClient().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
  },

  async list(prefix?: string): Promise<ListedObject[]> {
    const objects: ListedObject[] = [];
    let token: string | undefined;

    do {
      const page = await getClient().send(
        new ListObjectsV2Command({
          Bucket: bucket(),
          Prefix: prefix,
          ContinuationToken: token,
          MaxKeys: 1000,
        }),
      );
      for (const item of page.Contents ?? []) {
        if (!item.Key) continue;
        objects.push({
          key: item.Key,
          size: item.Size ?? 0,
          lastModified: item.LastModified ?? null,
        });
      }
      token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);

    return objects;
  },

  async deleteMany(keys: string[]): Promise<void> {
    const targets = keys.filter(Boolean);
    if (targets.length === 0) return;
    await getClient().send(
      new DeleteObjectsCommand({
        Bucket: bucket(),
        Delete: { Objects: targets.map((Key) => ({ Key })) },
      }),
    );
  },

  async getObject(key: string): Promise<StoredObjectBody | null> {
    try {
      const result = await getClient().send(
        new GetObjectCommand({ Bucket: bucket(), Key: key }),
      );
      if (!result.Body) return null;
      return {
        body: result.Body.transformToWebStream(),
        contentType: result.ContentType ?? "application/octet-stream",
        contentLength: result.ContentLength,
        etag: result.ETag,
        lastModified: result.LastModified,
      };
    } catch (error) {
      const name = (error as { name?: string }).name;
      if (name === "NoSuchKey" || name === "NotFound") return null;
      throw error;
    }
  },

  getUrl(key: string | null | undefined): string | null {
    if (!key) return null;
    if (/^https?:\/\//i.test(key)) return key;
    const base = env.storage.publicUrl;
    // Encode per segment so the path stays a path — some proxies and CDNs reject
    // or rewrite an encoded %2F in the URL.
    if (!base) return `/api/files/${key.split("/").map(encodeURIComponent).join("/")}`;
    return `${base}/${key.replace(/^\//, "")}`;
  },

  async replace(
    oldKey: string | null | undefined,
    input: UploadInput,
  ): Promise<StoredObject> {
    const stored = await r2Storage.upload(input);
    if (oldKey && oldKey !== input.key) {
      await r2Storage.delete(oldKey).catch(() => undefined);
    }
    return stored;
  },

  async createSignedUpload({
    key,
    contentType,
    expiresIn = 300,
  }: SignedUploadInput): Promise<SignedUpload> {
    const uploadUrl = await getSignedUrl(
      getClient(),
      new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType }),
      { expiresIn },
    );
    return {
      key,
      uploadUrl,
      publicUrl: r2Storage.getUrl(key) as string,
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    };
  },
};
