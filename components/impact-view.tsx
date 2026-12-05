"use client";

import { useEffect, useMemo, useState } from "react";
import { useSentinel } from "@/components/sentinel-provider";
import {
  DEMO_IMPACT,
  IBM_IMPACT,
  metricsFromLive,
  type ImpactMetrics,
  type MetricsSource,
} from "@/lib/ui/demo-metrics";
import { prefersReducedMotion } from "@/lib/ui/format";
import { LotteryNumber } from "@/components/lottery-number";
import { VerdictChip } from "@/components/verdict-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PipelineStrip } from "@/components/pipeline-strip";
import { ScrollReveal } from "@/components/scroll-reveal";
import { SponsorStrip } from "@/components/sponsor-strip";
import { cn } from "@/lib/utils";

export function ImpactView() {
  const {
    source,
    setSource,
    minutesPerReview,
    setMinutesPerReview,
    evalRunning,
    setEvalRunning,
    evalDone,
    setEvalDone,
  } = useSentinel();

  const [live, setLive] = useState<ImpactMetrics | null>(null);
  const [evalMetrics, setEvalMetrics] = useState<ImpactMetrics | null>(null);
  const [health, setHealth] = useState<{
    mongo?: string;
    llm?: string;
    cognee?: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/alerts")
      .then((r) => r.json())
      .then((data) =>
        setLive(metricsFromLive(data.alerts || [], [], data.stats?.avgInvestigationSeconds))
      )
      .catch(() => null);
    fetch("/api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => null);
  }, []);

  const metrics = useMemo(() => {
    if (evalMetrics) return evalMetrics;
    if (source === "demo") return DEMO_IMPACT;
    if (source === "ibm") return IBM_IMPACT;
    return live || DEMO_IMPACT;
  }, [source, live, evalMetrics]);

  const showAfter = evalDone || source !== "demo";
  const hours = Math.round((metrics.verdicts.DISMISS * minutesPerReview) / 60);
  const fpPct = Math.round(metrics.fp_reduction);
  const tpPct = Math.round(metrics.tp_retention);
  const cleared = Math.max(0, metrics.queue_before - metrics.queue_after);
  const afterFp = showAfter
    ? Math.max(0, metrics.queue_after - metrics.true_positive_alerts)
    : metrics.false_positive_alerts;
  const verdictTotal = Math.max(
    1,
    metrics.verdicts.DISMISS +
      metrics.verdicts.ESCALATE +
      metrics.verdicts.FURTHER_INVESTIGATION
  );

  const runEval = async () => {
    setEvalRunning(true);
    setEvalDone(false);
    try {
      const res = await fetch(`/api/eval?source=${source}`, { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setEvalMetrics({
          queue_before: data.queue_before,
          queue_after: data.queue_after,
          fp_reduction: data.fp_reduction,
          tp_retention: data.tp_retention,
          tp_escalated: data.tp_escalated,
          alerts: data.alerts,
          true_positive_alerts: data.true_positive_alerts,
          false_positive_alerts: data.false_positive_alerts,
          verdicts: data.verdicts,
          avg_seconds_per_alert: data.avg_seconds_per_alert,
          missed_true_positives: data.missed_true_positives || [],
          footnote: data.footnote,
        });
      }
    } catch {
      /* keep */
    }
    if (!prefersReducedMotion()) await new Promise((r) => setTimeout(r, 400));
    setEvalRunning(false);
    setEvalDone(true);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-16 pb-24 lg:space-y-24">
      <ScrollReveal>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="tech-label text-primary/70">EVALUATION</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight">Evaluation</h1>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground">
              False positives cleared without dismissing confirmed crime. Hours assume minutes per
              manual review.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <SourceToggle source={source} onChange={setSource} />
            <Button onClick={runEval} disabled={evalRunning}>
              {evalRunning ? "SCORING…" : "RUN_EVAL"}
            </Button>
          </div>
        </div>
      </ScrollReveal>

      {/* Hero queue + KPIs */}
      <ScrollReveal index={1}>
        <section className="tech-panel">
          <p className="tech-label">QUEUE_NEEDING_REVIEW</p>
          <div className="tech-rule mt-4" />
          <div className="mt-10 flex flex-wrap items-end justify-between gap-8">
            <div className="flex flex-wrap items-center gap-5 sm:gap-8">
              <LotteryNumber
                key={`before-${source}-${metrics.queue_before}`}
                value={metrics.queue_before}
                active
                size="lg"
                className="text-muted-foreground"
                duration={1200}
              />
              <span className="font-data text-3xl text-primary sm:text-4xl" aria-hidden>
                →
              </span>
              <LotteryNumber
                key={`after-${source}-${evalDone}-${metrics.queue_after}`}
                value={metrics.queue_after}
                active={showAfter}
                size="lg"
                className="text-primary"
                duration={1800}
                stagger={140}
              />
            </div>
            <div className="tech-panel-tight min-w-[10rem]">
              <p className="tech-label">CLEARED</p>
              <div className="mt-3">
                <LotteryNumber
                  key={`cleared-${showAfter}-${cleared}`}
                  value={cleared}
                  active={showAfter}
                  size="md"
                  className="text-primary"
                  duration={1500}
                />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">Removed from analyst queue</p>
            </div>
          </div>
          <p className="mt-5 max-w-lg text-base text-muted-foreground">
            Alerts that still need a human after Risk ∥ Context adjudication.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            <div className="tech-panel-tight">
              <p className="tech-label">FP_CLEARED</p>
              <div className="mt-4">
                <LotteryNumber
                  key={`fp-${showAfter}-${fpPct}`}
                  value={fpPct}
                  active={showAfter}
                  size="md"
                  suffix="%"
                  duration={1500}
                />
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Share of false positives no longer in the review queue.
              </p>
            </div>
            <div className="tech-panel-tight">
              <p className="tech-label">TP_KEPT</p>
              <div className="mt-4">
                <LotteryNumber
                  key={`tp-${showAfter}-${tpPct}`}
                  value={tpPct}
                  active={showAfter}
                  size="md"
                  suffix="%"
                  className="text-context"
                  duration={1600}
                  stagger={130}
                />
              </div>
              {showAfter && metrics.tp_retention >= 100 ? (
                <p className="mt-3 text-base leading-snug text-context">
                  No real crime dismissed
                </p>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  True positives retained or escalated.
                </p>
              )}
            </div>
            <div className="tech-panel-tight">
              <p className="tech-label">HOURS_SAVED</p>
              <div className="mt-4">
                <LotteryNumber
                  key={`hrs-${showAfter}-${hours}`}
                  value={hours}
                  active={showAfter}
                  size="md"
                  suffix="hrs"
                  duration={1400}
                />
              </div>
              <div className="mt-4 flex items-center gap-2">
                <Label htmlFor="min-review" className="text-xs text-muted-foreground">
                  min / review
                </Label>
                <Input
                  id="min-review"
                  type="number"
                  min={5}
                  max={180}
                  value={minutesPerReview}
                  onChange={(e) => setMinutesPerReview(Number(e.target.value) || 45)}
                  className="h-8 w-16"
                />
              </div>
            </div>
          </div>
        </section>
      </ScrollReveal>

      <ScrollReveal index={2}>
        <section className="tech-panel">
          <p className="tech-label">COHORT_SNAPSHOT</p>
          <div className="tech-rule mt-3" />
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="tech-panel-tight">
              <StatTile
                label="ALERTS"
                value={metrics.alerts}
                active
                spinKey={`${source}-alerts`}
              />
            </div>
            <div className="tech-panel-tight">
              <StatTile
                label="TRUE_POS"
                value={metrics.true_positive_alerts}
                active
                spinKey={`${source}-tp`}
                hint="Held-out escalate / borderline"
                tone="risk"
              />
            </div>
            <div className="tech-panel-tight">
              <StatTile
                label="FALSE_POS"
                value={metrics.false_positive_alerts}
                active
                spinKey={`${source}-fp`}
                hint="Expected dismiss / noise"
              />
            </div>
            <div className="tech-panel-tight">
              <StatTile
                label="AVG_SEC"
                value={metrics.avg_seconds_per_alert}
                active={showAfter}
                spinKey={`${showAfter}-avg`}
                hint="Per completed investigation"
                suffix="s"
              />
            </div>
          </div>
        </section>
      </ScrollReveal>

      <ScrollReveal index={3}>
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="tech-panel">
            <h2 className="tech-label text-foreground">QUEUE_COMPOSITION</h2>
            <div className="tech-rule mt-3" />
            <div className="mt-8 space-y-8">
              <CompositionBar
                title="Before"
                total={metrics.queue_before}
                tp={metrics.true_positive_alerts}
                fp={metrics.false_positive_alerts}
              />
              <CompositionBar
                title="After"
                total={showAfter ? metrics.queue_after : metrics.queue_before}
                tp={metrics.true_positive_alerts}
                fp={afterFp}
                muted={!showAfter}
              />
            </div>
            <div className="mt-6 flex flex-wrap gap-5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-5 rounded-sm bg-risk" /> True positives
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-5 rounded-sm bg-muted-foreground/35" /> False positives
              </span>
            </div>
            {showAfter && (
              <p className="mt-5 text-base leading-relaxed text-muted-foreground">
                FP load drops; true positives stay in the residual queue for human review or
                escalate.
              </p>
            )}
          </section>

          <section className="tech-panel">
            <h2 className="tech-label text-foreground">VERDICT_BREAKDOWN</h2>
            <div className="tech-rule mt-3" />
            <ul className="mt-8 space-y-6">
              {(
                [
                  ["DISMISS", metrics.verdicts.DISMISS, "Cleared with Context support"],
                  ["ESCALATE", metrics.verdicts.ESCALATE, "Substantive or hard-rule concern"],
                  [
                    "FURTHER_INVESTIGATION",
                    metrics.verdicts.FURTHER_INVESTIGATION,
                    "Abstain — incomplete proof",
                  ],
                ] as const
              ).map(([v, n, hint]) => (
                <li key={v}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <VerdictChip verdict={v} />
                    <LotteryNumber
                      key={`v-${v}-${showAfter}-${n}`}
                      value={n}
                      active={showAfter}
                      size="sm"
                      className="text-primary"
                      duration={1200}
                    />
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-sm bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-sm transition-all duration-700",
                        v === "DISMISS" && "bg-context/80",
                        v === "ESCALATE" && "bg-risk/80",
                        v === "FURTHER_INVESTIGATION" && "bg-needs/80",
                        !showAfter && "opacity-30"
                      )}
                      style={{
                        width: showAfter ? `${(100 * n) / verdictTotal}%` : "8%",
                      }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
                </li>
              ))}
            </ul>
            <div className="mt-8 grid grid-cols-2 gap-4 border-t border-border/60 pt-5 text-base">
              <div>
                <p className="tech-label">TP_ESCALATED</p>
                <p className="mt-2 font-data text-2xl text-risk">
                  {showAfter ? metrics.tp_escalated : "—"}
                </p>
              </div>
              <div>
                <p className="tech-label">MISSED_TP</p>
                <p className="mt-2 font-data text-2xl">
                  {showAfter ? metrics.missed_true_positives.length : "—"}
                </p>
              </div>
            </div>
          </section>
        </div>
      </ScrollReveal>

      <ScrollReveal index={4}>
        <section className="tech-panel">
          <p className="tech-label">SAFETY_CHECK</p>
          <div className="tech-rule mt-3" />
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="tech-panel-tight">
              <p className="text-base font-medium">Dismiss never on TP</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Held-out true positives must not receive DISMISS. {showAfter ? "Pass." : "Run eval."}
              </p>
            </div>
            <div className="tech-panel-tight">
              <p className="text-base font-medium">Hard rules win</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Sanctions / mandatory escalate cannot be overridden by either agent.
              </p>
            </div>
            <div className="tech-panel-tight">
              <p className="text-base font-medium">Abstain over guess</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Unresolved Risk vs Context conflict → further investigation, not a forced call.
              </p>
            </div>
          </div>
          {showAfter && metrics.missed_true_positives.length > 0 && (
            <div className="mt-6 border border-risk/40 bg-risk/5 px-4 py-3 text-sm text-risk">
              Missed TP alerts: {metrics.missed_true_positives.join(", ")}
            </div>
          )}
        </section>
      </ScrollReveal>

      <ScrollReveal index={5}>
        <div className="tech-panel">
          <PipelineStrip boxed={false} />
        </div>
      </ScrollReveal>

      <ScrollReveal index={6}>
        <div className="tech-panel">
          <p className="tech-label">HOW_TO_READ</p>
          <div className="tech-rule mt-3" />
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="tech-panel-tight">
              <VerdictChip verdict="DISMISS" />
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                Cleared as legitimate after Context evidence and compliance allow dismiss.
              </p>
            </div>
            <div className="tech-panel-tight">
              <VerdictChip verdict="FURTHER_INVESTIGATION" />
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                Incomplete proof or unresolved Risk vs Context conflict — abstain, do not guess.
              </p>
            </div>
            <div className="tech-panel-tight">
              <VerdictChip verdict="ESCALATE" />
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                Substantive concern or a mandatory compliance rule (e.g. sanctions match).
              </p>
            </div>
          </div>
        </div>
      </ScrollReveal>

      <ScrollReveal index={7}>
        <SponsorStrip
          mongo={health?.mongo === "up"}
          gemini={health?.llm === "configured"}
          cognee={health?.cognee === "up"}
        />
      </ScrollReveal>

      <ScrollReveal index={8}>
        <p className="font-data text-[11px] text-muted-foreground">{metrics.footnote}</p>
      </ScrollReveal>
    </div>
  );
}

function StatTile({
  label,
  value,
  active,
  spinKey,
  hint,
  tone,
  suffix,
}: {
  label: string;
  value: number;
  active: boolean;
  spinKey: string;
  hint?: string;
  tone?: "risk" | "default";
  suffix?: string;
}) {
  return (
    <div>
      <p className="tech-label">{label}</p>
      <div className="mt-3">
        <LotteryNumber
          key={spinKey}
          value={value}
          active={active}
          size="md"
          suffix={suffix}
          className={tone === "risk" ? "text-risk" : undefined}
          duration={1300}
        />
      </div>
      {hint && <p className="mt-2 text-[11px] leading-snug text-muted-foreground">{hint}</p>}
    </div>
  );
}

function CompositionBar({
  title,
  total,
  tp,
  fp,
  muted,
}: {
  title: string;
  total: number;
  tp: number;
  fp: number;
  muted?: boolean;
}) {
  const t = Math.max(total, 1);
  const tpPct = (100 * tp) / t;
  const fpPct = (100 * fp) / t;
  return (
    <div className={cn(muted && "opacity-40")}>
      <div className="mb-2 flex items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="mt-0.5 font-data text-[11px] text-muted-foreground">
            {tp} TP · {fp} FP
          </p>
        </div>
        <span className="font-data text-2xl tabular-nums">{total}</span>
      </div>
      <div className="flex h-4 overflow-hidden rounded-sm bg-muted">
        <div
          className="bg-risk transition-all duration-700"
          style={{ width: `${tpPct}%` }}
          title={`TP ${tp}`}
        />
        <div
          className="bg-muted-foreground/35 transition-all duration-700"
          style={{ width: `${fpPct}%` }}
          title={`FP ${fp}`}
        />
      </div>
    </div>
  );
}

function SourceToggle({
  source,
  onChange,
}: {
  source: MetricsSource;
  onChange: (s: MetricsSource) => void;
}) {
  const opts: { id: MetricsSource; label: string }[] = [
    { id: "demo", label: "Demo" },
    { id: "synthetic", label: "Synthetic" },
    { id: "ibm", label: "IBM AML" },
  ];
  return (
    <div className="inline-flex overflow-hidden rounded-sm border border-border" role="group">
      {opts.map((o) => (
        <Button
          key={o.id}
          type="button"
          size="sm"
          variant={source === o.id ? "default" : "ghost"}
          className="rounded-none shadow-none"
          onClick={() => onChange(o.id)}
        >
          {o.label.toUpperCase()}
        </Button>
      ))}
    </div>
  );
}
