"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { VerdictChip } from "@/components/verdict-chip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney } from "@/lib/ui/format";
import type { Recommendation } from "@/lib/types";
import { cn } from "@/lib/utils";

type Row = {
  alertId: string;
  amount: number;
  fromName: string;
  toName: string;
  status: string;
  recommendation?: Recommendation;
};

export function QueueRail({ activeAlertId }: { activeAlertId?: string }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/alerts")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Failed");
        setRows(d.alerts || []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const investigate = async (alertId: string) => {
    const res = await fetch(`/api/alerts/${alertId}/investigate`, { method: "POST" });
    const data = await res.json();
    if (res.ok) router.push(`/investigations/${data.investigationId}`);
  };

  return (
    <aside className="flex h-[calc(100vh-56px)] w-[240px] shrink-0 flex-col border-r bg-card">
      <div className="border-b px-4 py-4">
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
          Queue
        </p>
        <p className="font-data mt-1 text-sm">{rows.length} alerts</p>
      </div>
      <ScrollArea className="flex-1">
        {loading && (
          <div className="space-y-2 p-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        )}
        {error && (
          <p className="m-3 rounded-md border border-destructive/40 bg-destructive/5 px-2 py-2 text-xs text-destructive">
            {error}
          </p>
        )}
        {!loading && !rows.length && !error && (
          <p className="p-4 text-sm text-muted-foreground">No alerts in queue.</p>
        )}
        {rows.map((r) => {
          const active = r.alertId === activeAlertId;
          const rec =
            r.recommendation ||
            (r.status === "dismissed"
              ? "DISMISS"
              : r.status === "escalated"
                ? "ESCALATE"
                : r.status === "further_investigation"
                  ? "FURTHER_INVESTIGATION"
                  : undefined);
          return (
            <button
              key={r.alertId}
              type="button"
              onClick={() => investigate(r.alertId)}
              className={cn(
                "block w-full border-b px-3 py-2.5 text-left hover:bg-muted/50",
                active && "bg-muted"
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-data truncate text-[11px] text-fact">{r.alertId}</span>
                <span className="font-data text-[11px]">{formatMoney(r.amount)}</span>
              </div>
              <p className="mt-1 truncate text-[11px] text-muted-foreground">
                {r.fromName} → {r.toName}
              </p>
              <div className="mt-1.5">
                <VerdictChip verdict={rec} />
              </div>
            </button>
          );
        })}
      </ScrollArea>
    </aside>
  );
}
