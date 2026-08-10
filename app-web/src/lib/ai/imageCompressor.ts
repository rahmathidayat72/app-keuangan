// app-web/src/lib/ai/imageCompressor.ts
import sharp from "sharp";

/**
 * Mengompres & me-resize gambar struk sebelum dikirim ke API AI agar payload kecil
 * dan tidak memicu timeout (ETIMEDOUT) pada jaringan/upload.
 * Menghasilkan JPEG dengan dimensi maksimum `maxDimension` dan kualitas `quality`.
 * Jika proses kompresi gagal, buffer asli dikembalikan agar tidak menghalangi pipeline.
 */
export async function compressReceiptImage(
  imageBuffer: Buffer,
  maxDimension = 1280,
  quality = 80
): Promise<{ buffer: Buffer; mimeType: string }> {
  try {
    const compressed = await sharp(imageBuffer)
      .resize({
        width: maxDimension,
        height: maxDimension,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality })
      .toBuffer();

    if (compressed.length < imageBuffer.length) {
      return { buffer: compressed, mimeType: "image/jpeg" };
    }
    return { buffer: imageBuffer, mimeType: "image/jpeg" };
  } catch (err) {
    console.error("[image-compress] gagal kompresi gambar:", err);
    return { buffer: imageBuffer, mimeType: "image/jpeg" };
  }
}