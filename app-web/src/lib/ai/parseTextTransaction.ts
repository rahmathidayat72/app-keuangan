import { callOpenRouter } from "./openrouterClient";
import type { AiParseContext, ParsedTransactionResult } from "../../types/ai";

interface RawAiTransaction {
  amount: number | null;
  type: "INCOME" | "EXPENSE" | null;
  categoryName: string | null;
  walletName: string | null;
  pocketName: string | null;
  description: string | null;
  transactionDate: string | null;
  confidence: number | null;
}

const SYSTEM_PROMPT = `Kamu adalah asisten pencatatan keuangan keluarga. Tugasmu mengubah teks bebas pengguna menjadi data transaksi terstruktur.

Aturan:
- amount harus angka tanpa simbol mata uang (dalam IDR, contoh "25rb" -> 25000, "1,5jt" -> 1500000, "5 jt" -> 5000000).
- type: INCOME jika uang masuk (gaji, bonus, refund, kiriman), selain itu EXPENSE.
- walletName / pocketName / categoryName harus dicocokkan (fuzzy) dengan daftar yang diberikan pada context. Jika tidak ada kecocokan, isi null.
- confidence: skor 0.0 - 1.0 seberapa yakin kamu terhadap seluruh hasil parsing.
- transactionDate: format YYYY-MM-DD jika bisa dideteksi, selain itu null.
- description: ringkasan singkat transaksi.

Balas HANYA dengan JSON, tanpa markdown, tanpa teks lain.`;

function buildUserPrompt(text: string, context: AiParseContext): string {
  return `Teks pengguna:
"""${text}"""

Daftar wallet yang tersedia: ${context.wallets.length ? context.wallets.join(", ") : "(kosong)"}
Daftar kantong (pocket) yang tersedia: ${context.pockets.length ? context.pockets.join(", ") : "(kosong)"}
Daftar kategori yang tersedia: ${context.categories.length ? context.categories.join(", ") : "(kosong)"}`;
}

function isAmbiguous(result: ParsedTransactionResult, context: AiParseContext): boolean {
  const walletsMatch = context.wallets.filter(
    (w) => w.toLowerCase() === result.walletName?.toLowerCase()
  ).length;
  const pocketsMatch = context.pockets.filter(
    (p) => p.toLowerCase() === result.pocketName?.toLowerCase()
  ).length;
  return walletsMatch > 1 || pocketsMatch > 1;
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

export async function parseTextTransaction(
  text: string,
  context: AiParseContext
): Promise<ParsedTransactionResult> {
  if (!process.env.OPENROUTER_API_KEY) {
    return {
      amount: 0,
      type: "EXPENSE",
      description: text,
      confidenceScore: 0,
      isAmbiguous: true,
      rawInput: text,
    };
  }

  try {
    const rawText = await callOpenRouter(
      [
        { role: "user", content: SYSTEM_PROMPT },
        { role: "user", content: buildUserPrompt(text, context) },
      ],
      "json_object"
    );

    const parsed: RawAiTransaction = JSON.parse(stripMarkdown(rawText));

    const result: ParsedTransactionResult = {
      amount: parsed.amount ?? 0,
      type: parsed.type === "INCOME" ? "INCOME" : "EXPENSE",
      categoryName: parsed.categoryName ?? undefined,
      walletName: parsed.walletName ?? undefined,
      pocketName: parsed.pocketName ?? undefined,
      description: parsed.description ?? undefined,
      transactionDate: parsed.transactionDate ?? undefined,
      confidenceScore: parsed.confidence ?? 0,
      isAmbiguous: false,
      rawInput: text,
    };
    result.isAmbiguous = isAmbiguous(result, context);

    return result;
  } catch (error) {
    console.error("OpenRouter text parse error:", error);
    return {
      amount: 0,
      type: "EXPENSE",
      description: text,
      confidenceScore: 0,
      isAmbiguous: true,
      rawInput: text,
    };
  }
}
