import { NextResponse, after } from "next/server";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/types";
import type { Alert, Investigation } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id: alertId } = await ctx.params;
    const db = await getDb();
    const alert = await db.collection<Alert>(COLLECTIONS.alerts).findOne({ alertId });
    if (!alert) {
      return NextResponse.json({ error: `Alert not found: ${alertId}` }, { status: 404 });
    }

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

    // Run agent after response so the UI can poll live steps
    after(async () => {
      const { continueInvestigation } = await import("@/lib/agent/investigate");
      try {
        await continueInvestigation(db, alert, investigationId);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        await db.collection(COLLECTIONS.investigations).updateOne(
          { _id: investigationId },
          { $set: { status: "error", error: message, completedAt: new Date() } }
        );
      }
    });

    return NextResponse.json({
      investigationId: investigationId.toHexString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
