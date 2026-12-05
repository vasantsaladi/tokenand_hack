/**
 * Run investigation agent from CLI.
 * Usage: npm run try-agent -- alert_s1_layering
 */
import "dotenv/config";
import { getScriptDb } from "../lib/db";
import { runInvestigationAndWait } from "../lib/agent/investigate";
import { COLLECTIONS } from "../lib/types";
import { ObjectId } from "mongodb";

async function main() {
  const alertId = process.argv[2] || "alert_s1_layering";
  const { db, client } = await getScriptDb();
  console.log(`Investigating ${alertId}…`);
  const id = await runInvestigationAndWait(db, alertId);
  const inv = await db.collection(COLLECTIONS.investigations).findOne({
    _id: new ObjectId(id),
  });
  console.log(
    JSON.stringify(
      {
        id,
        status: inv?.status,
        steps: (inv?.steps as unknown[])?.length,
        recommendation: inv?.recommendation,
        confidence: inv?.confidence,
        findings: inv?.findings,
        violations: inv?.violations,
        evidenceCount: (inv?.evidence as unknown[])?.length,
        reportPreview: String(inv?.reportMarkdown || "").slice(0, 800),
      },
      null,
      2
    )
  );
  await client.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
