/**
 * Investigation entry points — orchestration lives in orchestrator.ts (PRD pipeline).
 */
import type { Db } from "mongodb";
import { ObjectId } from "mongodb";
import { textEmbedding } from "@/lib/llm";
import { promoteLesson } from "@/lib/memory/institutional";
import { COLLECTIONS } from "@/lib/types";
import type { Alert, Investigation, Recommendation, Violation } from "@/lib/types";
import { continueInvestigation } from "./orchestrator";

export { continueInvestigation };

export async function runInvestigationAndWait(
  db: Db,
  alertId: string
): Promise<string> {
  const alert = await db.collection<Alert>(COLLECTIONS.alerts).findOne({ alertId });
  if (!alert) throw new Error(`Alert not found: ${alertId}`);

  const doc: Investigation = {
    alertId,
    status: "running",
    steps: [],
    evidence: [],
    entityGraph: { nodes: [], edges: [] },
    findings: [],
    violations: [],
    startedAt: new Date(),
  };

  const insert = await db
    .collection(COLLECTIONS.investigations)
    .insertOne(doc as unknown as Record<string, unknown>);
  const investigationId = insert.insertedId;

  await db.collection(COLLECTIONS.alerts).updateOne(
    { alertId },
    { $set: { status: "investigating" } }
  );

  await continueInvestigation(db, alert, investigationId);
  return investigationId.toHexString();
}

function alertStatusFor(decision: Recommendation) {
  if (decision === "ESCALATE") return "escalated";
  if (decision === "FURTHER_INVESTIGATION") return "further_investigation";
  return "dismissed";
}

export async function recordDecision(
  db: Db,
  investigationId: string,
  decision: Recommendation,
  note: string,
  opts?: { promoteLesson?: boolean; lesson?: string }
) {
  const _id = new ObjectId(investigationId);
  const investigation = await db.collection(COLLECTIONS.investigations).findOne({
    _id,
  });
  if (!investigation) throw new Error("Investigation not found");

  await db.collection(COLLECTIONS.investigations).updateOne(
    { _id },
    {
      $set: {
        analystDecision: decision,
        analystNote: note,
        decidedAt: new Date(),
        memoryPromotionApproved: Boolean(opts?.promoteLesson),
        promotedLesson: opts?.lesson || note || undefined,
      },
    }
  );

  await db.collection(COLLECTIONS.alerts).updateOne(
    { alertId: investigation.alertId },
    { $set: { status: alertStatusFor(decision) } }
  );

  const typology =
    (investigation.violations as Violation[])?.[0]?.typology || "general";
  const featuresSummary = [
    typology,
    investigation.recommendation,
    decision,
    note,
    ...((investigation.findings as string[]) || []).slice(0, 5),
  ].join(" | ");

  await db.collection(COLLECTIONS.feedback).insertOne({
    alertId: investigation.alertId,
    typology,
    agentRecommendation: investigation.recommendation,
    analystDecision: decision,
    analystNote: note,
    featuresSummary,
    embedding: textEmbedding(featuresSummary),
    createdAt: new Date(),
  });

  let memory = null;
  if (opts?.promoteLesson) {
    const lessonText =
      opts.lesson ||
      note ||
      `Analyst disposition ${decision} for typology ${typology}`;
    memory = await promoteLesson(db, {
      sourceInvestigationId: investigationId,
      sourceAlertId: investigation.alertId as string,
      lesson: lessonText,
      typology,
    });
  }

  return { ok: true, memory };
}
