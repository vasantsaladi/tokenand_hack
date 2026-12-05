import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { llmAvailable, llmModelName } from "@/lib/llm";
import { cogneeConfigured, cogneeDataset, cogneeHealth } from "@/lib/memory/cognee";

export const dynamic = "force-dynamic";

export async function GET() {
  let mongo = "down";
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    mongo = "up";
  } catch {
    mongo = "down";
  }
  const cognee = await cogneeHealth();
  return NextResponse.json({
    status: mongo === "up" ? "ok" : "degraded",
    mongo,
    llm: llmAvailable() ? "configured" : "heuristic_fallback",
    model: llmModelName(),
    youCom: process.env.YOU_API_KEY ? "configured" : "seed_news_fallback",
    memory: cogneeConfigured()
      ? "cognee_cloud+mongodb_audit"
      : "mongodb_institutional_registry",
    cognee,
    cogneeDataset: cogneeConfigured() ? cogneeDataset() : null,
  });
}
