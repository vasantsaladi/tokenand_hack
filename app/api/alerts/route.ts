import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/types";
import type { Account, Alert, Entity, Transaction } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    const alerts = await db
      .collection<Alert>(COLLECTIONS.alerts)
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    const enriched = await Promise.all(
      alerts.map(async (a) => {
        const tx = await db
          .collection<Transaction>(COLLECTIONS.transactions)
          .findOne({ txId: a.txId });
        let fromName = "?";
        let toName = "?";
        let amount = 0;
        if (tx) {
          amount = tx.amount;
          const from = await db
            .collection<Account>(COLLECTIONS.accounts)
            .findOne({ accountId: tx.fromAccount });
          const to = await db
            .collection<Account>(COLLECTIONS.accounts)
            .findOne({ accountId: tx.toAccount });
          if (from) {
            const e = await db
              .collection<Entity>(COLLECTIONS.entities)
              .findOne({ _id: from.holderEntityId });
            fromName = e?.name || from.accountId;
          }
          if (to) {
            const e = await db
              .collection<Entity>(COLLECTIONS.entities)
              .findOne({ _id: to.holderEntityId });
            toName = e?.name || to.accountId;
          }
        }
        return {
          ...a,
          amount,
          fromName,
          toName,
        };
      })
    );

    const investigations = await db
      .collection(COLLECTIONS.investigations)
      .find({ status: "complete", completedAt: { $exists: true }, startedAt: { $exists: true } })
      .toArray();

    let avgMs = 0;
    if (investigations.length) {
      const total = investigations.reduce((s, inv) => {
        const start = new Date(inv.startedAt as string).getTime();
        const end = new Date(inv.completedAt as string).getTime();
        return s + Math.max(0, end - start);
      }, 0);
      avgMs = total / investigations.length;
    }

    const withRec = investigations.filter((i) => i.recommendation);
    const dismissPct =
      withRec.length === 0
        ? 0
        : Math.round(
            (100 * withRec.filter((i) => i.recommendation === "DISMISS").length) /
              withRec.length
          );

    const openCount = alerts.filter((a) => a.status === "open").length;
    const pendingInvestigations = await db
      .collection(COLLECTIONS.investigations)
      .countDocuments({ status: "running" });

    return NextResponse.json({
      alerts: enriched,
      stats: {
        totalAlerts: alerts.length,
        openAlerts: openCount,
        pendingInvestigations,
        completedInvestigations: investigations.length,
        recommendedDismiss: withRec.filter((i) => i.recommendation === "DISMISS").length,
        recommendedEscalate: withRec.filter((i) => i.recommendation === "ESCALATE").length,
        recommendedFurther: withRec.filter(
          (i) => i.recommendation === "FURTHER_INVESTIGATION"
        ).length,
        avgInvestigationSeconds: Math.round(avgMs / 1000),
        pctRecommendedDismiss: dismissPct,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
