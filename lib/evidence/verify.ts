/**
 * Evidence validation (PRD FR-06 / §14).
 * Reject fabricated IDs, strip unknown citations, verify numerical claims vs Mongo sources.
 */
import type { Db } from "mongodb";
import { createHash } from "crypto";
import { COLLECTIONS } from "@/lib/types";
import type { AgentFindings, Evidence, Recommendation } from "@/lib/types";

export function contentHash(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

/** Alert fields safe to send to investigators (no demo labels / expected outcomes). */
export function sanitizeAlertForAgents(alert: {
  alertId: string;
  txId: string;
  ruleTriggered: string;
  triggeredIndicators?: string[];
  riskScore: number;
  status: string;
  createdAt: Date | string;
}) {
  return {
    alertId: alert.alertId,
    txId: alert.txId,
    ruleTriggered: alert.ruleTriggered,
    triggeredIndicators: alert.triggeredIndicators || [alert.ruleTriggered],
    riskScore: alert.riskScore,
    status: alert.status,
    createdAt: alert.createdAt,
  };
}

export function filterEvidenceIds(
  cited: string[] | undefined,
  registry: Evidence[]
): { valid: string[]; rejected: string[] } {
  const allowed = new Set(registry.map((e) => e.id));
  const valid: string[] = [];
  const rejected: string[] = [];
  for (const id of cited || []) {
    if (allowed.has(id)) valid.push(id);
    else rejected.push(id);
  }
  return { valid: [...new Set(valid)], rejected: [...new Set(rejected)] };
}

export function sanitizeFindings(
  findings: AgentFindings,
  registry: Evidence[]
): { findings: AgentFindings; rejectedIds: string[] } {
  const { valid, rejected } = filterEvidenceIds(findings.evidenceIds, registry);
  const scrub = (lines: string[]) =>
    (lines || []).map((line) =>
      line.replace(/\[E\d+\]/g, (m) => {
        const id = m.slice(1, -1);
        return registry.some((e) => e.id === id) ? m : "[INVALID_EVIDENCE]";
      })
    );

  let lean = findings.lean;
  let confidence = findings.confidence;
  const missing = [...(findings.missingInformation || [])];

  if (rejected.length) {
    missing.push(
      `Rejected fabricated or inaccessible evidence IDs: ${rejected.join(", ")}`
    );
    if (lean === "DISMISS") {
      lean = "FURTHER_INVESTIGATION";
      confidence = Math.min(confidence, 0.45);
    }
  }

  return {
    findings: {
      ...findings,
      evidenceIds: valid,
      supportedFindings: scrub(findings.supportedFindings || []),
      contradictoryEvidence: scrub(findings.contradictoryEvidence || []),
      missingInformation: missing,
      lean,
      confidence,
    },
    rejectedIds: rejected,
  };
}

const AMOUNT_RE = /\$\s?([\d,]+(?:\.\d+)?)/g;

/** Verify $ amounts mentioned in findings against known transaction amounts. */
export async function verifyNumericalClaims(
  db: Db,
  findings: AgentFindings,
  knownTxIds: string[]
): Promise<{ ok: boolean; mismatches: string[] }> {
  const txs = await db
    .collection(COLLECTIONS.transactions)
    .find({ txId: { $in: knownTxIds } })
    .toArray();
  const amounts = new Set(
    txs.map((t) => Number(t.amount)).filter((n) => Number.isFinite(n))
  );
  // Also allow rounded/int forms
  for (const a of [...amounts]) {
    amounts.add(Math.round(a));
  }

  const mismatches: string[] = [];
  const text = [
    findings.hypothesis,
    ...(findings.supportedFindings || []),
  ].join(" ");

  let m: RegExpExecArray | null;
  const re = new RegExp(AMOUNT_RE.source, "g");
  while ((m = re.exec(text))) {
    const n = Number(m[1].replace(/,/g, ""));
    if (!Number.isFinite(n)) continue;
    // Allow small formatting differences; flag clearly invented large amounts
    const close = [...amounts].some((a) => Math.abs(a - n) < 0.01 || Math.abs(a - n) < 1);
    if (!close && n >= 100) {
      mismatches.push(`Unverified amount $${m[1]} not found in source transactions`);
    }
  }

  return { ok: mismatches.length === 0, mismatches };
}

export function assertNoEvalLabelsInPayload(payload: unknown): string[] {
  const s = JSON.stringify(payload);
  const leaks: string[] = [];
  for (const banned of [
    "scenarioExpected",
    "evalLabel",
    "isLaundering",
    "groundTruth",
    "laundering_label",
  ]) {
    if (s.includes(banned)) leaks.push(banned);
  }
  return leaks;
}

export function recommendationAfterVerification(
  lean: Recommendation,
  hasRejectedIds: boolean,
  hasNumMismatch: boolean,
  hasMissingDocs: boolean
): Recommendation {
  if (lean !== "DISMISS") return lean;
  if (hasRejectedIds || hasNumMismatch || hasMissingDocs) {
    return "FURTHER_INVESTIGATION";
  }
  return lean;
}
