import sharp from "sharp";

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

export type DetectedImageFormat = "jpeg" | "png" | "webp";

export function detectImageSignature(
  buffer: Uint8Array
): DetectedImageFormat | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: RIFF .... WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "webp";
  }

  return null;
}

export async function processAvatarBuffer(input: Buffer): Promise<Buffer> {
  if (input.length === 0 || input.length > MAX_AVATAR_BYTES) {
    throw new Error("AVATAR_SIZE_INVALID");
  }

  const format = detectImageSignature(input);
  if (!format) {
    throw new Error("AVATAR_FORMAT_INVALID");
  }

  // sharp strips EXIF metadata by default when withMetadata() is omitted.
  return sharp(input)
    .rotate()
    .resize(768, 1024, {
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 85 })
    .toBuffer();
}
