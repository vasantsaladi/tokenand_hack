/**
 * Deterministic compliance engine (PRD FR-09).
 * No LLM or memory entry may override these rules.
 */
import type { ComplianceResult, Evidence, Recommendation } from "@/lib/types";
import { POLICY_VERSION } from "@/lib/types";

export { POLICY_VERSION };

export type ComplianceInput = {
  evidence: Evidence[];
  sanctionsHits: {
    name: string;
    similarity: number;
    disprovenByDemographics: boolean;
    program: string;
  }[];
  hasIncompleteEvidence: boolean;
  unresolvedConflicts: number;
  proposedRecommendation: Recommendation;
  /** IDs cited by agents — must exist in evidence registry */
  citedEvidenceIds?: string[];
};

export function runComplianceChecks(input: ComplianceInput): {
  results: ComplianceResult[];
  forcedRecommendation?: Recommendation;
  blockDismiss: boolean;
} {
  const results: ComplianceResult[] = [];
  let forcedRecommendation: Recommendation | undefined;
  let blockDismiss = false;

  const hardSanction = input.sanctionsHits.find(
    (h) => h.similarity >= 0.85 && !h.disprovenByDemographics
  );
  if (hardSanction) {
    results.push({
      ruleId: "SANCTIONS_VERIFIED_MATCH",
      passed: false,
      severity: "force_escalate",
      message: `Verified sanctions match ≥0.85 for "${hardSanction.name}" (${hardSanction.program}) without demographic disproof. Mandatory escalation.`,
    });
    forcedRecommendation = "ESCALATE";
  } else {
    results.push({
      ruleId: "SANCTIONS_VERIFIED_MATCH",
      passed: true,
      severity: "info",
      message: "No unverified hard sanctions match requiring escalation.",
    });
  }

  const softSanction = input.sanctionsHits.find(
    (h) => h.similarity >= 0.7 && h.similarity < 0.85 && !h.disprovenByDemographics
  );
  if (softSanction && !hardSanction) {
    results.push({
      ruleId: "SANCTIONS_NEAR_MATCH",
      passed: false,
      severity: "block_dismiss",
      message: `Near sanctions match (${softSanction.similarity.toFixed(2)}) for "${softSanction.name}" — dismissal blocked pending verification.`,
    });
    blockDismiss = true;
  }

  if (input.hasIncompleteEvidence) {
    results.push({
      ruleId: "REQUIRED_EVIDENCE_PRESENT",
      passed: false,
      severity: "block_dismiss",
      message: "Required verification evidence is incomplete — dismissal not allowed.",
    });
    blockDismiss = true;
  } else {
    results.push({
      ruleId: "REQUIRED_EVIDENCE_PRESENT",
      passed: true,
      severity: "info",
      message: "Minimum evidence set present for adjudication.",
    });
  }

  if (input.unresolvedConflicts > 0) {
    results.push({
      ruleId: "UNRESOLVED_MANDATORY_CONFLICTS",
      passed: false,
      severity: "block_dismiss",
      message: `${input.unresolvedConflicts} unresolved conflict(s) prevent dismissal.`,
    });
    blockDismiss = true;
  } else {
    results.push({
      ruleId: "UNRESOLVED_MANDATORY_CONFLICTS",
      passed: true,
      severity: "info",
      message: "No unresolved mandatory conflicts.",
    });
  }

  // Fabricated / unknown citations
  const registry = new Set(input.evidence.map((e) => e.id));
  const malformed = input.evidence.filter((e) => !/^E\d+$/.test(e.id));
  const unknownCited = (input.citedEvidenceIds || []).filter((id) => !registry.has(id));
  if (malformed.length || unknownCited.length) {
    results.push({
      ruleId: "EVIDENCE_ID_VALID",
      passed: false,
      severity: "block_dismiss",
      message: `Unsupported evidence references: ${[...malformed.map((e) => e.id), ...unknownCited].join(", ") || "malformed registry"}`,
    });
    blockDismiss = true;
  } else {
    results.push({
      ruleId: "EVIDENCE_ID_VALID",
      passed: true,
      severity: "info",
      message: "All cited evidence IDs exist in the case registry.",
    });
  }

  const missingDocs = input.evidence.filter((e) => e.verificationStatus === "missing");
  if (missingDocs.length && input.proposedRecommendation === "DISMISS") {
    results.push({
      ruleId: "MISSING_DOCUMENTS_BLOCK_DISMISS",
      passed: false,
      severity: "block_dismiss",
      message: `${missingDocs.length} required document(s) missing — dismissal blocked.`,
    });
    blockDismiss = true;
  }

  results.push({
    ruleId: "POLICY_VERSION",
    passed: true,
    severity: "info",
    message: `Policy pack ${POLICY_VERSION}`,
  });

  if (
    blockDismiss &&
    !forcedRecommendation &&
    input.proposedRecommendation === "DISMISS"
  ) {
    forcedRecommendation = "FURTHER_INVESTIGATION";
  }

  return { results, forcedRecommendation, blockDismiss };
}

export function applyComplianceOverride(
  proposed: Recommendation,
  forced?: Recommendation
): Recommendation {
  if (!forced) return proposed;
  // Escalation always wins; further investigation overrides dismiss only
  if (forced === "ESCALATE") return "ESCALATE";
  if (forced === "FURTHER_INVESTIGATION" && proposed === "DISMISS") {
    return "FURTHER_INVESTIGATION";
  }
  return proposed;
}
