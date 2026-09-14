import imageCompression from "browser-image-compression";

const MAX_DIMENSION = 2560;
const MAX_SIZE_MB = 4;
const INITIAL_QUALITY = 0.85;

const COMPRESSIBLE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function compressImage(file: File): Promise<File> {
  if (!COMPRESSIBLE_TYPES.has(file.type)) return file;

  try {
    const compressed = await imageCompression(file, {
      maxSizeMB: MAX_SIZE_MB,
      maxWidthOrHeight: MAX_DIMENSION,
      initialQuality: INITIAL_QUALITY,
      fileType: file.type,
      useWebWorker: true,
    });

    if (compressed.size >= file.size) return file;

    return new File([compressed], file.name, {
      type: compressed.type,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}
