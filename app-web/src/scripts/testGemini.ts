import "dotenv/config";
import { parseTextTransaction } from "../lib/ai/parseTextTransaction";
import { evaluateParsedResult } from "../lib/ai/transactionParser";
import type { AiParseContext } from "../types/ai";

const context: AiParseContext = {
  wallets: ["BCA", "Mandiri", "Cash", "BNI"],
  pockets: ["Kantong Jajan", "Kantong Bensin", "Kantong Belanja"],
  categories: ["Makanan", "Transportasi", "Gaji", "Belanja", "Kesehatan"],
};

const samples = [
  "Beli kopi 25rb pakai BCA kantong jajan",
  "Terima gaji 5 juta ke Mandiri",
  "isi bensin 100 ribu cash",
  "belanja bulanan 1,5jt dari BNI kantong belanja",
  "refund baju 150rb",
];

async function main() {
  for (const sample of samples) {
    try {
      const result = await parseTextTransaction(sample, context);
      const evaluated = evaluateParsedResult(result);
      console.log("INPUT:", sample);
      console.log(
        "  amount:", result.amount,
        "| type:", result.type,
        "| wallet:", result.walletName,
        "| pocket:", result.pocketName,
        "| category:", result.categoryName
      );
      console.log("  confidence:", result.confidenceScore, "| status:", evaluated.status);
      console.log("---");
    } catch (e) {
      console.log("INPUT:", sample);
      console.log("  ERROR:", e instanceof Error ? e.message : e);
      console.log("---");
    }
  }
}

main();
