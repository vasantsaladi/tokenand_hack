/**
 * Institutional memory (PRD §4.2 / FR-12).
 * Dual-write: MongoDB audit registry + Cognee Cloud graph when configured.
 */
import type { Db } from "mongodb";
import { cosineSimilarity, textEmbedding } from "@/lib/llm";
import { COLLECTIONS } from "@/lib/types";
import type { MemoryLesson } from "@/lib/types";
import { randomUUID } from "crypto";
import {
  cogneeConfigured,
  cogneeRecall,
  cogneeRemember,
  formatLessonForCognee,
  parseCogneeLessonText,
} from "@/lib/memory/cognee";

async function searchMongo(
  db: Db,
  query: string,
  limit: number
): Promise<MemoryLesson[]> {
  const all = await db
    .collection<MemoryLesson>(COLLECTIONS.memoryLessons)
    .find({ approvalStatus: "approved" })
    .toArray();
  if (!all.length) return [];

  const q = textEmbedding(query);
  return all
    .map((m) => ({
      lesson: m,
      score: cosineSimilarity(m.embedding || textEmbedding(m.lesson), q),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.lesson);
}

export async function searchInstitutionalMemory(
  db: Db,
  query: string,
  limit = 3
): Promise<MemoryLesson[]> {
  // Prefer Cognee when configured; merge with Mongo so local promotions still surface.
  const mongoHits = await searchMongo(db, query, limit);

  if (!cogneeConfigured()) return mongoHits;

  try {
    const hits = await cogneeRecall(query, { limit: limit * 2 });
    const fromCognee: MemoryLesson[] = [];
    const seen = new Set(mongoHits.map((m) => m.memoryId));

    for (const hit of hits) {
      if (!hit.text) continue;
      const parsed = parseCogneeLessonText(hit.text);
      const memoryId =
        parsed.memoryId ||
        `cognee_${hit.metadata?.data_id?.slice(0, 8) || randomUUID().slice(0, 8)}`;
      if (seen.has(memoryId)) continue;
      seen.add(memoryId);

      // Prefer hydrated Mongo doc when we already dual-wrote
      const local = mongoHits.find((m) => m.memoryId === memoryId);
      if (local) {
        fromCognee.push(local);
        continue;
      }

      fromCognee.push({
        memoryId,
        cogneeReference: hit.metadata?.data_id || hit.metadata?.chunk_id,
        sourceInvestigationId: "cognee",
        sourceAlertId: parsed.sourceAlertId || "unknown",
        lesson: parsed.lesson,
        typology: parsed.typology || "general",
        approvalStatus: "approved",
        version: 1,
        validFrom: new Date(),
        influencedInvestigations: [],
      });
      if (fromCognee.length >= limit) break;
    }

    // Cognee first, fill with Mongo
    const merged = [...fromCognee];
    for (const m of mongoHits) {
      if (merged.length >= limit) break;
      if (!merged.some((x) => x.memoryId === m.memoryId)) merged.push(m);
    }
    return merged.slice(0, limit);
  } catch (err) {
    console.warn(
      "[cognee] recall failed, using Mongo fallback:",
      err instanceof Error ? err.message : err
    );
    return mongoHits;
  }
}

export async function promoteLesson(
  db: Db,
  input: {
    sourceInvestigationId: string;
    sourceAlertId: string;
    lesson: string;
    typology?: string;
  }
): Promise<MemoryLesson> {
  const memoryId = `mem_${randomUUID().slice(0, 8)}`;
  const typology = input.typology || "general";
  const doc: MemoryLesson = {
    memoryId,
    sourceInvestigationId: input.sourceInvestigationId,
    sourceAlertId: input.sourceAlertId,
    lesson: input.lesson,
    typology,
    approvalStatus: "approved",
    version: 1,
    validFrom: new Date(),
    embedding: textEmbedding(input.lesson),
    influencedInvestigations: [],
  };

  if (cogneeConfigured()) {
    try {
      const payload = formatLessonForCognee({
        memoryId,
        sourceAlertId: input.sourceAlertId,
        sourceInvestigationId: input.sourceInvestigationId,
        lesson: input.lesson,
        typology,
      });
      const result = await cogneeRemember(payload);
      if (result.error && result.status === "error") {
        console.warn("[cognee] remember failed:", result.error);
      } else {
        doc.cogneeReference =
          result.items?.[0]?.id || result.pipeline_run_id || result.dataset_id;
      }
    } catch (err) {
      console.warn(
        "[cognee] remember threw, Mongo-only promotion:",
        err instanceof Error ? err.message : err
      );
    }
  }

  await db.collection(COLLECTIONS.memoryLessons).insertOne(doc as never);
  return doc;
}

export async function markMemoryInfluence(
  db: Db,
  memoryIds: string[],
  investigationId: string
) {
  if (!memoryIds.length) return;
  await db.collection(COLLECTIONS.memoryLessons).updateMany(
    { memoryId: { $in: memoryIds } },
    { $addToSet: { influencedInvestigations: investigationId } }
  );
}

export function formatMemoryForPrompt(lessons: MemoryLesson[]): string {
  if (!lessons.length) {
    return "No authorized institutional lessons retrieved.";
  }
  return lessons
    .map(
      (l) =>
        `- [${l.memoryId}] (from ${l.sourceAlertId}${
          l.cogneeReference ? `; cognee=${l.cogneeReference}` : ""
        }): ${l.lesson} — prior cases are not proof; verify evidence independently.`
    )
    .join("\n");
}
