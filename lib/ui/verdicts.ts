import type { Recommendation } from "@/lib/types";

/** UI verdict keys — FURTHER_INVESTIGATION is the PRD disposition */
export type VerdictUi = "DISMISS" | "ESCALATE" | "FURTHER_INVESTIGATION";

export function toVerdictUi(
  rec?: Recommendation | string | null
): VerdictUi | null {
  if (!rec) return null;
  if (rec === "DISMISS") return "DISMISS";
  if (rec === "ESCALATE") return "ESCALATE";
  if (rec === "FURTHER_INVESTIGATION" || rec === "NEEDS_MORE_INFO") {
    return "FURTHER_INVESTIGATION";
  }
  return null;
}

export function verdictLabel(v: VerdictUi | Recommendation | string | null | undefined) {
  const ui = toVerdictUi(v as Recommendation) || (v as VerdictUi);
  if (ui === "DISMISS") return "Dismiss";
  if (ui === "ESCALATE") return "Escalate";
  if (ui === "FURTHER_INVESTIGATION") return "Further investigation";
  return "Pending";
}

export function verdictIcon(v: VerdictUi | null | undefined) {
  if (v === "DISMISS") return "✓";
  if (v === "ESCALATE") return "↑";
  if (v === "FURTHER_INVESTIGATION") return "…";
  return "·";
}

export function conflictResolutionLabel(
  r: "resolved_risk" | "resolved_context" | "unresolved" | string
) {
  if (r === "resolved_risk") return "Resolved toward Risk";
  if (r === "resolved_context") return "Resolved toward Context";
  if (r === "unresolved") return "Unresolved — needs analyst";
  return r;
}

export const VERDICT_COLORS = {
  DISMISS: "#00E5A8",
  ESCALATE: "#FF4D6D",
  FURTHER_INVESTIGATION: "#FFC14A",
  ACTION: "#00E0FF",
} as const;

export const DEMO_ALERTS = {
  dismiss: "alert_s4_payroll",
  escalate: "alert_s1_layering",
  needsInfo: "alert_s5_collision",
} as const;

export const TOOL_LABELS: Record<string, string> = {
  get_transaction: "Loading alerted payment",
  get_account: "Resolving account holders",
  get_entity: "Looking up entity profile",
  get_ownership: "Tracing ownership",
  search_sanctions: "Checking sanctions lists",
  search_adverse_media: "Searching adverse media",
  get_account_history: "Reviewing payment history",
  retrieve_document: "Retrieving supporting documents",
  search_similar_entities: "Matching name collisions",
  retrieve_institutional_memory: "Consulting institutional memory",
  search_case_memory: "Searching case memory",
  search_external_sources: "External source search",
  guard_prompt_injection: "Blocked prompt injection",
  adjudication: "Adjudication",
};
