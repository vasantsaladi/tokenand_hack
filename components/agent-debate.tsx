"use client";

import { useEffect, useMemo, useState } from "react";
import type { AgentFindings, Evidence, InvestigationStep } from "@/lib/types";
import { TOOL_LABELS } from "@/lib/ui/verdicts";
import { prefersReducedMotion } from "@/lib/ui/format";
import { VerdictChip } from "@/components/verdict-chip";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function weightFor(i: number) {
  return (i % 3) + 1;
}

type Props = {
  steps: InvestigationStep[];
  risk?: AgentFindings;
  context?: AgentFindings;
  evidence: Evidence[];
  running: boolean;
  onEvidenceClick?: (e: Evidence) => void;
};

export function AgentDebate({
  steps,
  risk,
  context,
  evidence,
  running,
  onEvidenceClick,
}: Props) {
  const [shown, setShown] = useState(0);

  const replay = useMemo(() => {
    if (steps.length) return steps;
    if (running) {
      return [
        {
          tool: "get_transaction",
          agent: "orchestrator" as const,
          outputSummary: "Loading alerted payment",
          input: {},
          timestamp: new Date(),
        },
      ];
    }
    return [];
  }, [steps, running]);

  useEffect(() => {
    if (!replay.length) {
      setShown(0);
      return;
    }
    if (prefersReducedMotion()) {
      setShown(replay.length);
      return;
    }
    setShown(0);
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setShown(i);
      if (i >= replay.length) clearInterval(id);
    }, 320);
    return () => clearInterval(id);
  }, [replay]);

  const visible = replay.slice(0, Math.max(shown, prefersReducedMotion() ? replay.length : shown));
  const riskSteps = visible.filter(
    (s) => s.agent === "risk" || (!s.agent && visible.indexOf(s) % 2 === 0)
  );
  const contextSteps = visible.filter(
    (s) => s.agent === "context" || (!s.agent && visible.indexOf(s) % 2 === 1)
  );

  const riskWeight = risk
    ? Math.min(12, risk.supportedFindings.length * 2 + Math.round((risk.confidence || 0) * 4))
    : Math.min(10, riskSteps.length);
  const contextWeight = context
    ? Math.min(
        12,
        context.supportedFindings.length * 2 + Math.round((context.confidence || 0) * 4)
      )
    : Math.min(10, contextSteps.length);
  const total = Math.max(1, riskWeight + contextWeight);
  const riskPct = (100 * riskWeight) / total;
  const showCards = shown >= Math.ceil(replay.length * 0.4) || !running;

  return (
    <section>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="tech-label text-primary/70">DEBATE</p>
          <h2 className="mt-2 text-lg font-semibold tracking-tight">Competing investigators</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Two drafts run in parallel: Risk lists possible AML indicators; Context lists plausible
            legitimate explanations. Both cite evidence. Neither draft is a finding of fact.
          </p>
        </div>
        {running && (
          <span className="font-data text-xs text-primary hud-live">AGENTS_LIVE…</span>
        )}
      </div>

      <div className="tech-rule mt-6" />

      <div className="mt-8">
        <div className="mb-3 flex justify-between text-xs font-medium">
          <span className="text-risk">Risk {riskWeight} · indicators</span>
          <span className="text-muted-foreground">Balance</span>
          <span className="text-context">Context {contextWeight} · explanation</span>
        </div>
        <div className="flex h-1.5 overflow-hidden rounded-sm bg-muted">
          <div
            className="bg-risk transition-all duration-500"
            style={{ width: `${riskPct}%` }}
            title={`Risk ${Math.round(riskPct)}%`}
          />
          <div
            className="bg-context transition-all duration-500"
            style={{ width: `${100 - riskPct}%` }}
            title={`Context ${Math.round(100 - riskPct)}%`}
          />
        </div>
      </div>

      <div className="mt-10 grid gap-10 md:grid-cols-2 md:gap-16">
        <Column
          title="Risk investigator"
          subtitle="Surfaces risk indicators"
          tone="risk"
          lean={risk?.lean}
          steps={riskSteps}
          cards={
            showCards
              ? (risk?.supportedFindings || []).map((f, i) => ({
                  text: f,
                  weight: weightFor(i),
                  evidenceIds: risk?.evidenceIds || [],
                }))
              : []
          }
          evidence={evidence}
          onEvidenceClick={onEvidenceClick}
        />
        <Column
          title="Context investigator"
          subtitle="Surfaces legitimate explanation"
          tone="context"
          lean={context?.lean}
          steps={contextSteps}
          cards={
            showCards
              ? (context?.supportedFindings || []).map((f, i) => ({
                  text: f,
                  weight: weightFor(i + 1),
                  evidenceIds: context?.evidenceIds || [],
                }))
              : []
          }
          evidence={evidence}
          onEvidenceClick={onEvidenceClick}
        />
      </div>
    </section>
  );
}

function Column({
  title,
  subtitle,
  tone,
  lean,
  steps,
  cards,
  evidence,
  onEvidenceClick,
  className,
}: {
  title: string;
  subtitle: string;
  tone: "risk" | "context";
  lean?: string;
  steps: InvestigationStep[];
  cards: { text: string; weight: number; evidenceIds: string[] }[];
  evidence: Evidence[];
  onEvidenceClick?: (e: Evidence) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3
            className={cn(
              "text-sm font-semibold",
              tone === "risk" ? "text-risk" : "text-context"
            )}
          >
            {title}
          </h3>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
        {lean && <VerdictChip verdict={lean} />}
      </div>

      <ul className="mt-4 space-y-1.5">
        {steps.slice(-5).map((s, i) => (
          <li key={`${s.tool}-${i}`} className="font-data text-[11px] text-muted-foreground">
            {TOOL_LABELS[s.tool] || s.tool}
          </li>
        ))}
        {!steps.length && (
          <li className="text-xs text-muted-foreground">Waiting for tool calls…</li>
        )}
      </ul>

      <div className="tech-rule my-5" />

      <div className="space-y-5">
        {cards.map((c, i) => (
          <div key={i} className="text-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="leading-relaxed">{c.text}</p>
              <span
                className={cn(
                  "font-data shrink-0 text-xs font-medium",
                  tone === "risk" ? "text-risk" : "text-context"
                )}
              >
                +{c.weight}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {c.evidenceIds.slice(0, 5).map((id) => {
                const ev = evidence.find((e) => e.id === id);
                return (
                  <Button
                    key={id}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="font-data h-6 rounded-full px-1.5 text-[11px] text-fact"
                    onClick={() => ev && onEvidenceClick?.(ev)}
                  >
                    [{id}]
                  </Button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
