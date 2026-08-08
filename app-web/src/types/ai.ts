export type ParsedTransactionType = "INCOME" | "EXPENSE";

export interface ParsedTransactionResult {
  amount: number;
  type: ParsedTransactionType;
  categoryName?: string;
  walletName?: string;
  pocketName?: string;
  description?: string;
  transactionDate?: string;
  confidenceScore: number;
  isAmbiguous: boolean;
  rawInput: string;
}

export interface AiParseContext {
  wallets: string[];
  pockets: string[];
  categories: string[];
}
