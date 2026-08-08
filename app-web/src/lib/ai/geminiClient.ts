import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey && process.env.NODE_ENV !== "test") {
  console.warn("GEMINI_API_KEY belum diatur di environment. AI services akan menuju fallback.");
}

export const ai = new GoogleGenAI({ apiKey: apiKey ?? "dummy-key" });

export const AI_MODEL = "gemini-2.0-flash";

export const MIN_CONFIDENCE = 0.7;
