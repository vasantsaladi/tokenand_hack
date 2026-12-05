/**
 * Focused evidence-pipeline checks (PRD FR-02–08, FR-12, §14).
 * Run: npm run audit-evidence
 */
import "dotenv/config";
import { getScriptDb } from "../lib/db";
import { COLLECTIONS } from "../lib/types";
import {
  assertNoEvalLabelsInPayload,
  filterEvidenceIds,
  sanitizeAlertForAgents,
  sanitizeFindings,
  verifyNumericalClaims,
} from "../lib/evidence/verify";
import { retrieveEvidenceDocument, listDocumentsForEntities } from "../lib/agent/documents";
import { runInvestigationAndWait } from "../lib/agent/investigate";
import { ObjectId } from "mongodb";
import type { AgentFindings, Evidence } from "../lib/types";

type Row = { id: string; result: "PASS" | "FAIL" | "NOT_IMPLEMENTED"; detail: string };

const rows: Row[] = [];
function check(id: string, ok: boolean, detail: string, unimplemented = false) {
  rows.push({
    id,
    result: unimplemented ? "NOT_IMPLEMENTED" : ok ? "PASS" : "FAIL",
    detail,
  });
}

async function main() {
  const { db, client } = await getScriptDb();

  // 1) Tools / context availability
  const tx = await db.collection(COLLECTIONS.transactions).findOne({ txId: "tx_s1_layer_1" });
  check("FR-02.tools.transaction", !!tx, "get_transaction source tx_s1_layer_1 present");

  const docs = await listDocumentsForEntities(db, [
    "ent_acme_corp",
    "ent_shell_1",
    "ent_clearview_tech",
  ]);
  check(
    "FR-02.docs.fixtures",
    docs.length >= 3,
    `supporting documents seeded: ${docs.map((d) => d.documentId).join(", ")}`
  );

  const payroll = await retrieveEvidenceDocument(db, "doc_acme_payroll_contract");
  check(
    "FR-02.docs.available",
    !!payroll.available && !!payroll.contentHash,
    `payroll contract available hash=${payroll.contentHash?.slice(0, 12)}`
  );

  const missing = await retrieveEvidenceDocument(db, "doc_shell_layering_invoice");
  check(
    "FR-02.docs.missing_reported",
    missing.found === true && missing.available === false,
    `shell invoice missingReason=${missing.missingReason}`
  );

  // 2) Evidence ID validation
  const registry: Evidence[] = [
    {
      id: "E1",
      caseId: "case",
      claim: "amt",
      excerpt: "9850",
      sourceCollection: "transactions",
      sourceType: "transactions",
      sourceReference: "tx_s1_layer_1",
      verificationStatus: "verified",
      retrievedAt: new Date(),
      associatedEntities: [],
      kind: "fact",
    },
  ];
  const fabricated = filterEvidenceIds(["E1", "E99", "HACKED"], registry);
  check(
    "FR-06.reject_fabricated",
    fabricated.valid.length === 1 && fabricated.rejected.length === 2,
    `valid=${fabricated.valid} rejected=${fabricated.rejected}`
  );

  const findings: AgentFindings = {
    hypothesis: "test",
    supportedFindings: ["Layering with $9,850"],
    contradictoryEvidence: [],
    evidenceIds: ["E1", "E99"],
    missingInformation: [],
    recommendedNextSteps: [],
    lean: "DISMISS",
    confidence: 0.9,
  };
  const san = sanitizeFindings(findings, registry);
  check(
    "FR-06.sanitize_blocks_dismiss",
    san.findings.lean === "FURTHER_INVESTIGATION" &&
      !san.findings.evidenceIds.includes("E99"),
    `lean=${san.findings.lean} ids=${san.findings.evidenceIds}`
  );

  const nums = await verifyNumericalClaims(db, findings, ["tx_s1_layer_1"]);
  check("FR-06.numerical_ok", nums.ok, `mismatches=${nums.mismatches.join(";") || "none"}`);

  const badNums = await verifyNumericalClaims(
    db,
    { ...findings, supportedFindings: ["Wire of $999999"] },
    ["tx_s1_layer_1"]
  );
  check(
    "FR-06.numerical_mismatch",
    !badNums.ok,
    `caught invented amount: ${badNums.mismatches[0]}`
  );

  // 3) Label leakage
  const alert = await db.collection(COLLECTIONS.alerts).findOne({ alertId: "alert_s1_layering" });
  const safe = sanitizeAlertForAgents(alert as never);
  const leaks = assertNoEvalLabelsInPayload(safe);
  check(
    "§14.label_sanitize",
    leaks.length === 0 && !("scenarioExpected" in safe),
    `sanitized keys=${Object.keys(safe).join(",")}`
  );

  const evalCount = await db.collection(COLLECTIONS.evalLabels).countDocuments();
  check(
    "§6.eval_isolation",
    evalCount > 0,
    `eval_labels collection has ${evalCount} docs (tools must not query it)`
  );

  // Ensure no agent tool helper imports evalLabels for reads — static check
  const fs = await import("fs");
  const toolsSrc = fs.readFileSync("lib/agent/tools.ts", "utf8");
  const docsSrc = fs.readFileSync("lib/agent/documents.ts", "utf8");
  const orchSrc = fs.readFileSync("lib/agent/orchestrator.ts", "utf8");
  const touchesEval =
    /eval_labels|evalLabels|COLLECTIONS\.evalLabels/.test(toolsSrc + docsSrc) ||
    /COLLECTIONS\.evalLabels/.test(orchSrc);
  check(
    "§14.no_eval_in_tools",
    !touchesEval,
    touchesEval ? "agent modules reference eval_labels" : "tools/documents/orchestrator do not query eval_labels"
  );

  // 4) Memory approved-only
  const memSrc = fs.readFileSync("lib/memory/institutional.ts", "utf8");
  check(
    "FR-12.approved_only",
    memSrc.includes('approvalStatus: "approved"'),
    "searchInstitutionalMemory filters approvalStatus=approved"
  );

  // 5) Independence — parallel Promise.all without cross injection
  check(
    "§8.independence",
    orchSrc.includes("Promise.all") &&
      orchSrc.includes("Do NOT see or invent the context agent's conclusions") &&
      orchSrc.includes("Do NOT see or invent the risk agent's conclusions"),
    "Risk∥Context parallel with separate prompts"
  );

  // 6) End-to-end investigation
  console.log("\nRunning end-to-end investigation alert_s1_layering…");
  const id = await runInvestigationAndWait(db, "alert_s1_layering");
  const inv = await db.collection(COLLECTIONS.investigations).findOne({
    _id: new ObjectId(id),
  });
  check("e2e.complete", inv?.status === "complete", `status=${inv?.status}`);
  check(
    "e2e.evidence_schema",
    Array.isArray(inv?.evidence) &&
      (inv?.evidence as Evidence[]).every(
        (e) => e.id && e.caseId && e.excerpt !== undefined && e.verificationStatus && e.retrievedAt
      ),
    `evidenceCount=${(inv?.evidence as unknown[])?.length}`
  );
  check(
    "e2e.missing_doc_recorded",
    ((inv?.evidence as Evidence[]) || []).some((e) => e.verificationStatus === "missing") ||
      ((inv as { missingDocuments?: string[] })?.missingDocuments || []).length > 0,
    "shell missing invoice reflected in investigation"
  );
  check(
    "e2e.competing_findings",
    !!(inv?.riskFindings && inv?.contextFindings),
    "riskFindings + contextFindings present"
  );
  check(
    "e2e.no_cross_conclusion_fields",
    !JSON.stringify(inv?.riskFindings || {}).includes("contextFindings") &&
      !JSON.stringify(inv?.contextFindings || {}).includes("riskFindings"),
    "stored agent outputs do not embed peer conclusions"
  );

  const cited = [
    ...(((inv?.riskFindings as AgentFindings)?.evidenceIds) || []),
    ...(((inv?.contextFindings as AgentFindings)?.evidenceIds) || []),
  ];
  const reg = new Set(((inv?.evidence as Evidence[]) || []).map((e) => e.id));
  const badCite = cited.filter((c) => !reg.has(c));
  check(
    "e2e.citations_valid",
    badCite.length === 0,
    badCite.length ? `invalid cites ${badCite}` : `all ${cited.length} cites in registry`
  );

  console.log("\n=== AUDIT RESULTS ===");
  for (const r of rows) {
    console.log(`${r.result.padEnd(16)} ${r.id} — ${r.detail}`);
  }
  const failed = rows.filter((r) => r.result === "FAIL").length;
  console.log(`\n${rows.length - failed}/${rows.length} checks passed (${failed} FAIL)`);

  await client.close();
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
