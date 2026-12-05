/**
 * LLM wrapper — prefers Gemini (Google AI Studio) per PRD, falls back to
 * OpenAI-compatible chat completions when LLM_BASE_URL / provider dictates.
 *
 * Env:
 *   GEMINI_API_KEY or LLM_API_KEY
 *   LLM_MODEL (default: gemini-4-hydrogen per Agentic Finance Hack free tier)
 *   LLM_PROVIDER = gemini | openai
 */

export type JSONSchemaHint = Record<string, unknown>;

function apiKey(): string | undefined {
  return process.env.GEMINI_API_KEY || process.env.LLM_API_KEY;
}

function provider(): "gemini" | "openai" {
  if (process.env.LLM_PROVIDER === "openai") return "openai";
  if (process.env.LLM_PROVIDER === "gemini") return "gemini";
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.LLM_BASE_URL?.includes("googleapis")) return "gemini";
  if (process.env.LLM_API_KEY && !process.env.LLM_BASE_URL) return "openai";
  return process.env.LLM_API_KEY ? "openai" : "gemini";
}

export function llmModelName(): string {
  return (
    process.env.LLM_MODEL ||
    (provider() === "gemini" ? "gemini-4-hydrogen" : "gpt-4o-mini")
  );
}

export function llmAvailable(): boolean {
  return Boolean(apiKey());
}

function parseJSON<T>(content: string): T {
  try {
    return JSON.parse(content) as T;
  } catch {
    const match = content.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]) as T;
    throw new Error(`Failed to parse LLM JSON: ${content.slice(0, 200)}`);
  }
}

async function chatGemini<T>(
  system: string,
  user: string,
  schema?: JSONSchemaHint
): Promise<T> {
  const key = apiKey();
  if (!key) throw new Error("GEMINI_API_KEY / LLM_API_KEY is not set");

  const model = llmModelName();
  const schemaHint = schema
    ? `\n\nRespond with ONLY valid JSON matching this shape:\n${JSON.stringify(schema, null, 2)}`
    : `\n\nRespond with ONLY valid JSON.`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system + schemaHint }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini error ${res.status}: ${text}`);
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const content = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "";
  if (!content) throw new Error("Gemini returned empty content");
  return parseJSON<T>(content);
}

async function chatOpenAI<T>(
  system: string,
  user: string,
  schema?: JSONSchemaHint
): Promise<T> {
  const key = apiKey();
  if (!key) throw new Error("LLM_API_KEY is not set");

  const base = process.env.LLM_BASE_URL || "https://api.openai.com/v1";
  const schemaHint = schema
    ? `\n\nRespond with ONLY valid JSON matching this shape:\n${JSON.stringify(schema, null, 2)}`
    : `\n\nRespond with ONLY valid JSON.`;

  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: llmModelName(),
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system + schemaHint },
        { role: "user", content: user },
      ],
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`LLM error ${res.status}: ${text}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("LLM returned empty content");
  return parseJSON<T>(content);
}

export async function chatJSON<T = unknown>(
  system: string,
  user: string,
  schema?: JSONSchemaHint
): Promise<T> {
  if (provider() === "gemini") {
    return chatGemini<T>(system, user, schema);
  }
  return chatOpenAI<T>(system, user, schema);
}

/** Cheap bag-of-words embedding fallback (swap for Gemini Embedding 2 when available). */
export function textEmbedding(text: string, dims = 64): number[] {
  const vec = new Array(dims).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  for (const t of tokens) {
    let h = 0;
    for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0;
    vec[h % dims] += 1;
  }
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / ((Math.sqrt(na) || 1) * (Math.sqrt(nb) || 1));
}
