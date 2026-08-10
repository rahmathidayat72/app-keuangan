import { callOpenRouter } from "./openrouterClient";
import { compressReceiptImage } from "./imageCompressor";
import type { ParsedTransactionResult } from "../../types/ai";

interface RawReceiptData {
  totalAmount: number | null;
  transactionDate: string | null;
  merchantName: string | null;
  categoryName: string | null;
  description: string | null;
  confidence: number | null;
}

const OCR_PROMPT = `Analisis foto struk belanja ini dan ekstrak data transaksi.
- totalAmount: total belanja dalam IDR (angka, tanpa simbol). Contoh "Rp 25.000" -> 25000, "TOTAL 100000" -> 100000.
- transactionDate: tanggal transaksi format YYYY-MM-DD jika ada.
- merchantName: nama toko/merchant.
- categoryName: estimasi kategori pengeluaran (misal Makanan, Transportasi, Belanja).
- description: ringkasan singkat isi struk.
- confidence: skor 0.0 - 1.0 seberapa yakin kamu terhadap hasil OCR.

Balas HANYA dengan JSON, tanpa markdown, tanpa teks lain.`;

function toDataUrl(buffer: Buffer, mimeType: string): string {
  return `data:${mimeType};base64,${buffer.toString("base64")}`;
}

function stripMarkdown(raw: string): string {
  let cleaned = raw
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) {
    cleaned = cleaned.slice(start, end + 1);
  }

  // Perbaikan umum output model AI: kunci/nilai memakai single-quote
  // atau spasi setelah koma (valid untuk JSON5, tidak valid untuk JSON murni)
  cleaned = cleaned
    .replace(/([{,])\s*'([^']+)'\s*:/g, '$1"$2":')
    .replace(/:\s*'([^']*)'/g, ':"$1"')
    .replace(/,\s*}/g, "}")
    .replace(/,\s*]/g, "]");

  return cleaned;
}

export async function parseReceiptOCR(
  imageBuffer: Buffer
): Promise<ParsedTransactionResult> {
  if (!process.env.OPENROUTER_API_KEY) {
    return {
      amount: 0,
      type: "EXPENSE",
      confidenceScore: 0,
      isAmbiguous: true,
      rawInput: "[foto struk]",
    };
  }

  try {
    // Kompres + resize gambar agar payload kecil dan tidak memicu timeout upload
    const compressed = await compressReceiptImage(imageBuffer, 1280, 80);

    const rawText = await callOpenRouter(
      [
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: { url: toDataUrl(compressed.buffer, compressed.mimeType) },
            },
            { type: "text", text: OCR_PROMPT },
          ],
        },
      ],
      "json_object"
    );

    const parsed: RawReceiptData = JSON.parse(stripMarkdown(rawText));

    return {
      amount: parsed.totalAmount ?? 0,
      type: "EXPENSE",
      categoryName: parsed.categoryName ?? undefined,
      description: parsed.description ?? parsed.merchantName ?? undefined,
      transactionDate: parsed.transactionDate ?? undefined,
      confidenceScore: parsed.confidence ?? 0,
      isAmbiguous: false,
      rawInput: `[foto struk: ${parsed.merchantName ?? "tidak dikenal"}]`,
    };
  } catch (error) {
    console.error("OpenRouter receipt OCR error:", error);
    return {
      amount: 0,
      type: "EXPENSE",
      confidenceScore: 0,
      isAmbiguous: true,
      rawInput: "[foto struk]",
    };
  }
}
