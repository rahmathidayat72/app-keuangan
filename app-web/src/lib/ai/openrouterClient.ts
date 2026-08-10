export const OPENROUTER_MODEL = "google/gemini-2.5-flash";

export const MIN_CONFIDENCE = 0.7;

export const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

export async function callOpenRouter(
  contents: Array<{ role: "user" | "assistant" | "system"; content: unknown }>,
  responseFormat?: "json_object"
): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY belum diatur.");
  }

  const payload: Record<string, unknown> = {
    model: OPENROUTER_MODEL,
    messages: contents,
    temperature: 0,
    max_tokens: 1024,
  };

  if (responseFormat) {
    payload.response_format = { type: responseFormat };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);

  try {
    const res = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "Keuangan Keluarga",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`OpenRouter error ${res.status}: ${body.slice(0, 500)}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    return data.choices?.[0]?.message?.content ?? "";
  } catch (err) {
    if ((err as Error).name === "AbortError") {
      throw new Error("OpenRouter request timeout (45 detik).");
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
