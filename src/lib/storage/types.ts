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

export interface StorageService {
  readonly name: string;
  upload(input: UploadInput): Promise<StoredObject>;
  delete(key: string): Promise<void>;
  deleteMany(keys: string[]): Promise<void>;
  getUrl(key: string | null | undefined): string | null;
  replace(oldKey: string | null | undefined, input: UploadInput): Promise<StoredObject>;
  createSignedUpload(input: SignedUploadInput): Promise<SignedUpload>;
}
