export interface StoredObject {
  key: string;
  url: string;
  size?: number;
  mimeType?: string;
}

export interface UploadInput {
  key: string;
  body: Buffer | Uint8Array;
  contentType: string;
  cacheControl?: string;
}

export interface SignedUploadInput {
  key: string;
  contentType: string;
  expiresIn?: number;
}

export interface SignedUpload {
  key: string;
  uploadUrl: string;
  publicUrl: string;
  expiresAt: string;
}

export interface StoredObjectBody {
  body: ReadableStream<Uint8Array>;
  contentType: string;
  contentLength?: number;
  etag?: string;
  lastModified?: Date;
}

export interface ListedObject {
  key: string;
  size: number;
  lastModified: Date | null;
}

export interface StorageService {
  readonly name: string;
  upload(input: UploadInput): Promise<StoredObject>;
  delete(key: string): Promise<void>;
  deleteMany(keys: string[]): Promise<void>;
  /** Every stored object, for reconciling the bucket against the database. */
  list(prefix?: string): Promise<ListedObject[]>;
  getUrl(key: string | null | undefined): string | null;
  /** Streams an object back, or null when it does not exist. */
  getObject(key: string): Promise<StoredObjectBody | null>;
  replace(oldKey: string | null | undefined, input: UploadInput): Promise<StoredObject>;
  createSignedUpload(input: SignedUploadInput): Promise<SignedUpload>;
}
