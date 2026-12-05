"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSentinel } from "@/components/sentinel-provider";
import { LotteryNumber } from "@/components/lottery-number";
import { PipelineStrip } from "@/components/pipeline-strip";
import { ScrollReveal } from "@/components/scroll-reveal";
import { SponsorStrip } from "@/components/sponsor-strip";
import { VerdictChip } from "@/components/verdict-chip";
import { Button } from "@/components/ui/button";
import { formatTs } from "@/lib/ui/format";
import type { Recommendation } from "@/lib/types";
import { cn } from "@/lib/utils";

type AlertRow = {
  alertId: string;
  status: string;
  ruleTriggered: string;
  amount?: number;
  createdAt?: string;
  recommendation?: Recommendation;
};

export function TeamLeadView() {
  const router = useRouter();
  const { decisions, setView } = useSentinel();
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [stats, setStats] = useState<{ avgInvestigationSeconds?: number } | null>(null);
  const [health, setHealth] = useState<{
    mongo?: string;
    llm?: string;
    cognee?: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/alerts")
      .then((r) => r.json())
      .then((d) => {
        setAlerts(d.alerts || []);
        setStats(d.stats || null);
      })
      .finally(() => setLoading(false));
    fetch("/api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => null);
  }, []);

  const open = alerts.filter((a) => a.status === "open" || a.status === "investigating");
  const investigating = alerts.filter((a) => a.status === "investigating");
  const closed = alerts.filter((a) =>
    ["dismissed", "escalated", "further_investigation"].includes(a.status)
  );
  const decisionList = Object.values(decisions).sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()
  );
  const agreed = decisionList.filter((d) => d.acceptedAgent).length;
  const overridden = decisionList.filter((d) => !d.acceptedAgent).length;
  const agreement = decisionList.length
    ? Math.round((100 * agreed) / decisionList.length)
    : null;

  const ageing = useMemo(() => {
    const now = Date.now();
    return open
      .map((a) => ({
        ...a,
        ageH: Math.max(0, Math.round((now - new Date(a.createdAt || now).getTime()) / 3600000)),
      }))
      .sort((a, b) => b.ageH - a.ageH)
      .slice(0, 10);
  }, [open]);

  const ageBuckets = useMemo(() => {
    const now = Date.now();
    const full = open.map((a) =>
      Math.max(0, Math.round((now - new Date(a.createdAt || now).getTime()) / 3600000))
    );
    return {
      fresh: full.filter((h) => h < 24).length,
      day: full.filter((h) => h >= 24 && h < 48).length,
      stale: full.filter((h) => h >= 48).length,
    };
  }, [open]);

  const byRule = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of open) {
      m.set(a.ruleTriggered, (m.get(a.ruleTriggered) || 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [open]);

  const goQueue = () => {
    setView("queue");
    router.push("/");
  };

  return (
    <div className="mx-auto max-w-5xl space-y-16 pb-24 lg:space-y-24">
      <ScrollReveal>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="tech-label text-primary/70">OPS</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight">Ops health</h1>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground">
              Live queue load for the team lead. Open alerts, ageing, and how often analysts agree
              with Sentinel this session.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={goQueue}>
              Open queue
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setView("impact");
                router.push("/");
              }}
            >
              Evaluation
            </Button>
          </div>
        </div>
      </ScrollReveal>

      {/* Where you are */}
      <ScrollReveal index={1}>
        <nav aria-label="Ops sections" className="flex flex-wrap gap-x-6 gap-y-2 font-data text-[11px]">
          {[
            ["#ops-kpis", "KPIs"],
            ["#ops-load", "Queue load"],
            ["#ops-ageing", "Ageing"],
            ["#ops-decisions", "Session decisions"],
            ["#ops-pipeline", "Pipeline"],
          ].map(([href, label]) => (
            <a
              key={href}
              href={href}
              className="text-primary/70 underline-offset-4 hover:text-primary hover:underline"
            >
              {label}
            </a>
          ))}
        </nav>
      </ScrollReveal>

      {/* KPIs */}
      <ScrollReveal index={2}>
        <section id="ops-kpis" className="tech-panel">
          <p className="tech-label">LIVE_KPIS</p>
          <div className="tech-rule mt-3" />
          <div className="mt-8 grid gap-6 sm:grid-cols-3 sm:gap-6">
            <div className="tech-panel-tight">
              <p className="tech-label">OPEN_ALERTS</p>
              <div className="mt-4">
                <LotteryNumber
                  key={`open-${loading}-${open.length}`}
                  value={open.length}
                  active={!loading}
                  size="md"
                  duration={1400}
                />
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                Status open or investigating · {investigating.length} in flight
              </p>
            </div>
            <div className="tech-panel-tight">
              <p className="tech-label">AVG_SEC</p>
              <div className="mt-4">
                <LotteryNumber
                  key={`avg-${stats?.avgInvestigationSeconds ?? 0}`}
                  value={stats?.avgInvestigationSeconds ?? 0}
                  active={stats?.avgInvestigationSeconds != null}
                  size="md"
                  suffix="s"
                  duration={1500}
                />
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                Mean investigation duration (completed cases)
              </p>
            </div>
            <div className="tech-panel-tight">
              <p className="tech-label">AGREEMENT</p>
              <div className="mt-4">
                <LotteryNumber
                  key={`agr-${agreement ?? "x"}`}
                  value={agreement ?? 0}
                  active={agreement != null}
                  size="md"
                  suffix="%"
                  className="text-context"
                  duration={1600}
                />
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                {decisionList.length
                  ? `${agreed} approve · ${overridden} override this session`
                  : "Approve or override a case to populate"}
              </p>
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* Queue load breakdown */}
      <ScrollReveal index={3}>
        <section id="ops-load" className="tech-panel">
          <p className="tech-label">QUEUE_LOAD</p>
          <div className="tech-rule mt-3" />
          <div className="mt-8 grid gap-4 sm:grid-cols-4">
            <div className="tech-panel-tight">
              <LoadTile label="TOTAL" value={alerts.length} active={!loading} />
            </div>
            <div className="tech-panel-tight">
              <LoadTile label="OPEN" value={open.length} active={!loading} tone="primary" />
            </div>
            <div className="tech-panel-tight">
              <LoadTile label="IN_FLIGHT" value={investigating.length} active={!loading} />
            </div>
            <div className="tech-panel-tight">
              <LoadTile label="CLOSED" value={closed.length} active={!loading} tone="context" />
            </div>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="tech-panel-tight">
              <p className="tech-label">AGE_BUCKETS</p>
              <div className="mt-5 space-y-4">
                <AgeBar label="< 24h" count={ageBuckets.fresh} total={open.length || 1} tone="ok" />
                <AgeBar
                  label="24–48h"
                  count={ageBuckets.day}
                  total={open.length || 1}
                  tone="warn"
                />
                <AgeBar
                  label="> 48h"
                  count={ageBuckets.stale}
                  total={open.length || 1}
                  tone="risk"
                />
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                Open alerts only. Red = SLA risk for the lead.
              </p>
            </div>
            <div className="tech-panel-tight">
              <p className="tech-label">OPEN_BY_RULE</p>
              <ul className="mt-5 space-y-3">
                {byRule.map(([rule, n]) => (
                  <li key={rule} className="flex items-center justify-between gap-4 text-base">
                    <span className="truncate text-muted-foreground">{rule}</span>
                    <span className="font-data text-primary">{n}</span>
                  </li>
                ))}
                {!byRule.length && (
                  <li className="text-base text-muted-foreground">No open alerts.</li>
                )}
              </ul>
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* Ageing + decisions */}
      <ScrollReveal index={4}>
        <div className="grid gap-6 lg:grid-cols-2">
          <section id="ops-ageing" className="tech-panel">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="tech-label">AGEING_OPEN</p>
                <p className="mt-2 text-base text-muted-foreground">
                  Oldest open cases first — clear these before new intake.
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={goQueue}>
                Queue →
              </Button>
            </div>
            <div className="tech-rule mt-3" />
            {!ageing.length && (
              <p className="py-10 text-center text-base text-muted-foreground">
                Queue clear — no open alerts.
              </p>
            )}
            <ul className="mt-4 divide-y divide-border/50">
              {ageing.map((a) => (
                <li key={a.alertId} className="flex items-center justify-between gap-3 py-3.5 text-base">
                  <div className="min-w-0">
                    <p className="font-data text-fact">{a.alertId}</p>
                    <p className="mt-0.5 truncate text-sm text-muted-foreground">
                      {a.ruleTriggered}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {a.recommendation && <VerdictChip verdict={a.recommendation} />}
                    <span
                      className={cn(
                        "font-data tabular-nums",
                        a.ageH > 48 ? "text-risk" : "text-muted-foreground"
                      )}
                    >
                      {a.ageH}h
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section id="ops-decisions" className="tech-panel">
            <div>
              <p className="tech-label">SESSION_DECISIONS</p>
              <p className="mt-2 text-base text-muted-foreground">
                Human approve / override recorded in this browser session.
              </p>
            </div>
            <div className="tech-rule mt-3" />
            {!decisionList.length ? (
              <div className="mt-8 space-y-4">
                <p className="text-base leading-relaxed text-muted-foreground">
                  Empty until an analyst finishes a case. Open an alert from the queue, run Risk ∥
                  Context, then Approve or Override.
                </p>
                <ol className="space-y-3 text-base text-muted-foreground">
                  <li className="flex gap-3">
                    <span className="font-data text-primary">01</span>
                    Go to Alert queue (nav or button above)
                  </li>
                  <li className="flex gap-3">
                    <span className="font-data text-primary">02</span>
                    Open a case → wait for disposition
                  </li>
                  <li className="flex gap-3">
                    <span className="font-data text-primary">03</span>
                    Approve / Override — it appears here
                  </li>
                </ol>
                <Button size="sm" onClick={goQueue}>
                  Go to alert queue
                </Button>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-border/50">
                {decisionList.map((d) => (
                  <li
                    key={d.alertId}
                    className="flex flex-wrap items-center justify-between gap-2 py-3.5 text-base"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-data text-fact">{d.alertId}</span>
                      <VerdictChip verdict={d.decision} />
                      <span className="text-xs text-muted-foreground">
                        {d.acceptedAgent ? "Approved agent" : "Override"}
                      </span>
                    </div>
                    <span className="text-sm text-muted-foreground">{formatTs(d.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </ScrollReveal>

      <ScrollReveal index={5}>
        <section id="ops-pipeline" className="tech-panel">
          <PipelineStrip boxed={false} />
        </section>
      </ScrollReveal>

      <ScrollReveal index={6}>
        <section className="tech-panel">
          <p className="tech-label">WHERE_TO_GO</p>
          <div className="tech-rule mt-3" />
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <WhereCard
              label="QUEUE"
              title="Alert queue"
              body="Analyst intake — open cases, filter by verdict."
              onClick={goQueue}
            />
            <WhereCard
              label="EVAL"
              title="Evaluation"
              body="FP cleared, TP kept, hours saved — judge metrics."
              onClick={() => {
                setView("impact");
                router.push("/");
              }}
            />
            <WhereCard
              label="MEMORY"
              title="Institutional memory"
              body="Human-promoted lessons retrieved on later cases."
              onClick={() => router.push("/memory")}
            />
          </div>
        </section>
      </ScrollReveal>

      <ScrollReveal index={7}>
        <SponsorStrip
          mongo={health?.mongo === "up"}
          gemini={health?.llm === "configured"}
          cognee={health?.cognee === "up"}
        />
      </ScrollReveal>
    </div>
  );
}

function LoadTile({
  label,
  value,
  active,
  tone,
}: {
  label: string;
  value: number;
  active: boolean;
  tone?: "primary" | "context";
}) {
  return (
    <div>
      <p className="tech-label">{label}</p>
      <div className="mt-3">
        <LotteryNumber
          key={`${label}-${value}`}
          value={value}
          active={active}
          size="md"
          className={cn(
            tone === "primary" && "text-primary",
            tone === "context" && "text-context"
          )}
          duration={1200}
        />
      </div>
    </div>
  );
}

function AgeBar({
  label,
  count,
  total,
  tone,
}: {
  label: string;
  count: number;
  total: number;
  tone: "ok" | "warn" | "risk";
}) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-data tabular-nums">{count}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-sm bg-muted">
        <div
          className={cn(
            "h-full rounded-sm transition-all duration-700",
            tone === "ok" && "bg-context/70",
            tone === "warn" && "bg-needs/70",
            tone === "risk" && "bg-risk/80"
          )}
          style={{ width: `${Math.min(100, (100 * count) / Math.max(total, 1))}%` }}
        />
      </div>
    </div>
  );
}

function WhereCard({
  label,
  title,
  body,
  onClick,
}: {
  label: string;
  title: string;
  body: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tech-panel-tight group w-full text-left transition-colors hover:border-primary/40"
    >
      <p className="tech-label text-primary/70 group-hover:text-primary">{label}</p>
      <p className="mt-2 text-base font-semibold tracking-tight group-hover:text-primary">{title}</p>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </button>
  );
}
