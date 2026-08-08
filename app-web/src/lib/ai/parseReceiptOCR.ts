import { callOpenRouter } from "./openrouterClient";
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
  const cleaned = raw
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) {
    return cleaned.slice(start, end + 1);
  }
  return cleaned;
}

export async function parseReceiptOCR(
  imageBuffer: Buffer,
  mimeType: string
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
    const rawText = await callOpenRouter(
      [
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: { url: toDataUrl(imageBuffer, mimeType) },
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
