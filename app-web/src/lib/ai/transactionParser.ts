import { MIN_CONFIDENCE } from "./openrouterClient";
import type { ParsedTransactionResult } from "../../types/ai";

export type AiReviewStatus = "COMPLETED" | "NEEDS_REVIEW";

export interface AiParsedPayload {
  result: ParsedTransactionResult;
  status: AiReviewStatus;
}

export function evaluateParsedResult(result: ParsedTransactionResult): AiParsedPayload {
  if (result.confidenceScore < MIN_CONFIDENCE) {
    return {
      result: {
        ...result,
        isAmbiguous: true,
      },
      status: "NEEDS_REVIEW",
    };
  }

  if (result.isAmbiguous || result.amount <= 0) {
    return {
      result,
      status: "NEEDS_REVIEW",
    };
  }

  return {
    result,
    status: "COMPLETED",
  };
}
