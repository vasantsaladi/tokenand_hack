"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import ReactMarkdown from "react-markdown";
import { AgentDebate } from "@/components/agent-debate";
import { OwnershipGraph } from "@/components/ownership-graph";
import { QueueRail } from "@/components/queue-rail";
import { VerdictChip } from "@/components/verdict-chip";
import { useSentinel } from "@/components/sentinel-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatMoney, formatTs } from "@/lib/ui/format";
import { toVerdictUi, verdictLabel, TOOL_LABELS } from "@/lib/ui/verdicts";
import type {
  AgentFindings,
  ComplianceResult,
  ConflictRecord,
  Evidence,
  GraphEdge,
  GraphNode,
  InvestigationStep,
  Recommendation,
} from "@/lib/types";
import { ScrollReveal } from "@/components/scroll-reveal";
import { Snackbar } from "@/components/snackbar";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type AlertMeta = {
  alertId: string;
  amount: number;
  fromName: string;
  toName: string;
  ruleTriggered: string;
  createdAt?: string;
};

type Investigation = {
  _id: string;
  alertId: string;
  status: string;
  steps: InvestigationStep[];
  evidence: Evidence[];
  entityGraph: { nodes: GraphNode[]; edges: GraphEdge[] };
  riskFindings?: AgentFindings;
  contextFindings?: AgentFindings;
  conflicts?: ConflictRecord[];
  complianceResults?: ComplianceResult[];
  recommendation?: Recommendation;
  confidence?: number;
  reportMarkdown?: string;
  analystDecision?: Recommendation;
  retrievedMemoryIds?: string[];
  retrievedLessons?: {
    memoryId: string;
    lesson: string;
    sourceAlertId: string;
    typology: string;
    cogneeReference?: string;
  }[];
  guardEvents?: { kind: string; detail: string; source?: string }[];
  error?: string;
};

function evidenceKindBadge(e: Evidence) {
  if (e.kind === "fact" || e.verificationStatus === "verified") {
    return <Badge variant="fact">Verified fact</Badge>;
  }
  if (e.kind === "historical_lesson") {
    return <Badge variant="human">Memory lesson</Badge>;
  }
  if (e.kind === "hypothesis_support" || e.kind === "external") {
    return <Badge variant="outline">Hypothesis</Badge>;
  }
  return <Badge variant="pending">{e.verificationStatus}</Badge>;
}

export function InvestigationView({ id }: { id: string }) {
  const { recordDecision, decisions } = useSentinel();
  const [inv, setInv] = useState<Investigation | null>(null);
  const [alert, setAlert] = useState<AlertMeta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvidence, setSelectedEvidence] = useState<Evidence | null>(null);
  const [rightTab, setRightTab] = useState<"evidence" | "audit">("evidence");
  const [note, setNote] = useState("");
  const [promoteLesson, setPromoteLesson] = useState(false);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideChoice, setOverrideChoice] = useState<Recommendation>("ESCALATE");
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const res = await fetch(`/api/investigations/${id}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load");
        if (alive) setInv(data);
        return data.status === "running";
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : String(e));
        return false;
      }
    };
    poll();
    const t = setInterval(async () => {
      if (!(await poll())) clearInterval(t);
    }, 1200);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [id]);

  useEffect(() => {
    if (!inv?.alertId) return;
    fetch("/api/alerts")
      .then((r) => r.json())
      .then((data) => {
        const row = (data.alerts || []).find((a: AlertMeta) => a.alertId === inv.alertId);
        if (row) setAlert(row);
      })
      .catch(() => null);
  }, [inv?.alertId]);

  useEffect(() => {
    if (inv?.evidence?.length && !selectedEvidence) setSelectedEvidence(inv.evidence[0]);
  }, [inv?.evidence, selectedEvidence]);

  const hardRules = useMemo(
    () =>
      (inv?.complianceResults || []).filter(
        (r) => r.severity === "force_escalate" || r.severity === "block_dismiss"
      ),
    [inv?.complianceResults]
  );

  const infoRules = useMemo(
    () => (inv?.complianceResults || []).filter((r) => r.severity === "info"),
    [inv?.complianceResults]
  );

  const guardEvents = useMemo(() => {
    if (inv?.guardEvents?.length) return inv.guardEvents;
    return (inv?.steps || [])
      .filter(
        (s) =>
          s.tool === "guard_prompt_injection" ||
          /inject|blocked instruction/i.test(s.outputSummary || "")
      )
      .map((s) => ({ detail: s.outputSummary, source: undefined as string | undefined }));
  }, [inv]);

  const missingInfo = useMemo(() => {
    const set = new Set<string>();
    for (const f of inv?.riskFindings?.missingInformation || []) set.add(f);
    for (const f of inv?.contextFindings?.missingInformation || []) set.add(f);
    for (const c of inv?.conflicts || []) {
      if (c.resolution === "unresolved") set.add(c.rationale);
    }
    return [...set];
  }, [inv]);

  const submitDecision = (decision: Recommendation, accepted: boolean) => {
    startTransition(async () => {
      setError(null);
      const res = await fetch(`/api/investigations/${id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          note,
          promoteLesson: promoteLesson && Boolean(note.trim()),
          lesson: promoteLesson ? note.trim() || undefined : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save");
        return;
      }
      recordDecision({
        alertId: inv!.alertId,
        decision,
        note,
        acceptedAgent: accepted,
        at: new Date().toISOString(),
      });
      setSaved(true);
      setOverrideOpen(false);
      setToast(
        accepted
          ? `Approved · ${verdictLabel(decision)}`
          : `Recorded · ${verdictLabel(decision)}`
      );
      setInv(await (await fetch(`/api/investigations/${id}`)).json());
    });
  };

  const exportAudit = () => {
    if (!inv) return;
    const lines = (inv.steps || []).map(
      (s, i) =>
        `${i + 1}\t${s.timestamp}\t${s.agent || "system"}\t${s.tool}\t${s.outputSummary}`
    );
    const blob = new Blob(
      [
        `Sentinel audit · ${inv.alertId}\nVerdict: ${inv.recommendation}\n\n` +
          lines.join("\n"),
      ],
      { type: "text/plain" }
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `sentinel-audit-${inv.alertId}.txt`;
    a.click();
  };

  if (error && !inv) {
    return (
      <Alert variant="destructive" className="m-4">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (!inv) {
    return (
      <div className="flex h-[calc(100vh-56px)]">
        <div className="w-[240px] border-r p-3">
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="flex-1 space-y-3 p-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    );
  }

  const rec = inv.recommendation;
  const ui = toVerdictUi(rec);
  const decided = inv.analystDecision || decisions[inv.alertId]?.decision;

  return (
    <div className="flex h-[calc(100vh-56px)] overflow-hidden bg-background">
      <div className="hidden lg:block">
        <QueueRail activeAlertId={inv.alertId} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <ScrollArea className="flex-1">
          <div className="space-y-20 px-5 py-8 pb-28 lg:space-y-28 lg:px-8">
            <ScrollReveal>
            <header className="border-b border-border pb-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-data text-xs text-fact">{inv.alertId}</p>
                <h1 className="mt-1 text-lg font-semibold">
                  {alert?.fromName || "Sender"}
                  <span className="mx-2 font-normal text-muted-foreground">→</span>
                  {alert?.toName || "Receiver"}
                </h1>
                <p className="mt-1 font-data text-xl">{alert ? formatMoney(alert.amount) : "—"}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {alert?.ruleTriggered || "—"} · {formatTs(alert?.createdAt)} · {inv.status}
                </p>
              </div>
              <div className="text-right">
                <VerdictChip verdict={rec} size="lg" />
                {rec && (
                  <p className="mt-1 font-data text-xs text-muted-foreground">
                    {Math.round((inv.confidence || 0) * 100)}% confidence
                  </p>
                )}
                {decided && (
                  <p className="mt-2 flex flex-wrap items-center justify-end gap-2">
                    <Badge variant="human">Human decision</Badge>
                    <VerdictChip verdict={decided} />
                  </p>
                )}
              </div>
              </div>
              {inv.status === "running" && (
                <div className="mt-5" role="status" aria-live="polite" aria-label="Investigation in progress">
                  <div className="mb-2 flex justify-between font-data text-[11px] text-muted-foreground">
                    <span>Investigating…</span>
                    <span>{inv.steps?.length || 0} tools</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-sm bg-muted">
                    <div
                      className="h-full bg-primary transition-all duration-500"
                      style={{
                        width: `${Math.min(92, 12 + (inv.steps?.length || 0) * 8)}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </header>
            </ScrollReveal>

            {!!(inv.retrievedLessons?.length || inv.retrievedMemoryIds?.length) && (
              <ScrollReveal index={1}>
              <div>
                <p className="tech-label text-primary/70">MEMORY</p>
                <p className="mt-2 text-sm font-medium">Lessons applied from memory</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Prior approved cases inform context. They do not prove this transaction.
                </p>
                <ul className="mt-2 space-y-2">
                  {(inv.retrievedLessons || []).map((l) => (
                    <li key={l.memoryId} className="text-sm">
                        <span className="font-data text-fact">{l.memoryId}</span>
                      <span className="text-muted-foreground"> from {l.sourceAlertId}</span>
                      <p className="mt-0.5">{l.lesson}</p>
                    </li>
                  ))}
                </ul>
              </div>
              </ScrollReveal>
            )}

            <ScrollReveal index={2}>
            <AgentDebate
              steps={inv.steps || []}
              risk={inv.riskFindings}
              context={inv.contextFindings}
              evidence={inv.evidence || []}
              running={inv.status === "running"}
              onEvidenceClick={(e) => {
                setSelectedEvidence(e);
                setRightTab("evidence");
              }}
            />
            </ScrollReveal>

            {!!inv.conflicts?.length && (
              <ScrollReveal index={3}>
              <section>
                <h2 className="text-base font-semibold">Conflict resolution</h2>
                <Separator className="mt-2" />
                <ul className="mt-3 divide-y">
                  {inv.conflicts.map((c, i) => (
                    <li key={i} className="py-3 text-sm">
                      <p className="text-risk">Risk: {c.claimRisk}</p>
                      <p className="mt-1 text-context">Context: {c.claimContext}</p>
                      <p className="mt-2 font-data text-xs text-muted-foreground">
                        {c.resolution} · {c.rationale}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
              </ScrollReveal>
            )}

            <ScrollReveal index={4}>
            <section>
              <p className="tech-label text-primary/70">ADJUDICATOR</p>
              <h2 className="mt-2 text-lg font-semibold tracking-tight">Disposition</h2>
              <div className="tech-rule mt-4" />
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <VerdictChip verdict={rec} size="lg" />
                {rec && (
                  <span className="font-data text-lg">
                    {Math.round((inv.confidence || 0) * 100)}%
                  </span>
                )}
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {inv.riskFindings && inv.contextFindings
                  ? ui === "ESCALATE"
                    ? `Risk outweighs context after compliance review. ${inv.riskFindings.hypothesis.slice(0, 140)}`
                    : ui === "DISMISS"
                      ? `Context is supported by verifiable history. ${inv.contextFindings.hypothesis.slice(0, 140)}`
                      : "Unresolved uncertainty. Sentinel returns needs more info rather than guessing."
                  : inv.status === "running"
                    ? "Waiting for both investigators…"
                    : "Disposition pending."}
              </p>

              {!!hardRules.length && (
                <Alert variant="destructive" className="mt-3">
                  <AlertTitle>Mandatory — cannot be overridden by any agent</AlertTitle>
                  <AlertDescription>
                    <ul className="mt-1 space-y-1">
                      {hardRules.map((r, i) => (
                        <li key={i}>
                          <span className="font-data text-muted-foreground">{r.ruleId}</span>{" "}
                          {r.message}
                        </li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}

              {!!infoRules.length && (
                <div className="mt-3">
                  <p className="text-xs font-medium text-muted-foreground">Compliance checks</p>
                  <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
                    {infoRules.map((r, i) => (
                      <li key={i}>
                        <span className="font-data">{r.ruleId}</span> {r.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {!!guardEvents.length && (
                <Alert className="mt-3 border-needs/40 bg-needs/10">
                  <AlertTitle className="text-needs">
                    Prompt injection blocked in untrusted source
                  </AlertTitle>
                  <AlertDescription>
                    {guardEvents.map((g, i) => (
                      <p key={i} className="mt-1">
                        {g.detail}
                      </p>
                    ))}
                  </AlertDescription>
                </Alert>
              )}

              {!!missingInfo.length && (
                <div className="mt-3">
                  <p className="text-sm font-medium">Still needed from a human</p>
                  <ul className="mt-1 list-disc pl-4 text-sm text-muted-foreground">
                    {missingInfo.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
            </ScrollReveal>

            <ScrollReveal index={5}>
            <section>
              <p className="tech-label text-primary/70">GRAPH</p>
              <h2 className="mt-1 text-base font-semibold">Ownership and money flow</h2>
              <Separator className="mt-2" />
              <div className="mt-3">
                <OwnershipGraph
                  nodes={inv.entityGraph?.nodes || []}
                  edges={inv.entityGraph?.edges || []}
                  reveal={
                    inv.status === "complete" || (inv.entityGraph?.nodes?.length || 0) > 2
                  }
                />
              </div>
            </section>
            </ScrollReveal>

            {inv.reportMarkdown && (
              <ScrollReveal index={6}>
              <section>
                <p className="tech-label text-primary/70">REPORT</p>
                <h2 className="mt-1 text-base font-semibold">Cited summary</h2>
                <Separator className="mt-2" />
                <article className="mt-3 text-sm leading-relaxed text-muted-foreground [&_h1]:text-sm [&_h1]:font-semibold [&_h1]:text-foreground [&_h2]:mt-3 [&_h2]:text-xs [&_h2]:font-semibold [&_li]:ml-4 [&_li]:list-disc">
                  <ReactMarkdown
                    components={{
                      a: ({ href, children }) => {
                        const eid = href?.replace("#", "");
                        const ev = inv.evidence?.find((e) => e.id === eid);
                        if (ev) {
                          return (
                            <button
                              type="button"
                                className="font-data text-fact underline"
                              onClick={() => {
                                setSelectedEvidence(ev);
                                setRightTab("evidence");
                              }}
                            >
                              {children}
                            </button>
                          );
                        }
                        return <span>{children}</span>;
                      },
                    }}
                  >
                    {inv.reportMarkdown.replace(/\[(E\d+)\]/g, "[$1](#$1)")}
                  </ReactMarkdown>
                </article>
              </section>
              </ScrollReveal>
            )}
          </div>
        </ScrollArea>

        <div className="border-t bg-card px-4 py-4 lg:px-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-[200px] flex-1 space-y-3">
              <div>
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  <Badge variant="human">Human decision</Badge>
                  Approval required
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>Agent</span>
                  <VerdictChip verdict={rec} />
                  {decided ? (
                    <>
                      <span>→ Human</span>
                      <VerdictChip verdict={decided} />
                    </>
                  ) : null}
                </p>
              </div>
              {!decided && !saved && (
                <div className="space-y-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="analyst-note" className="tech-label text-[10px]">
                      ANALYST_NOTE
                    </Label>
                    <Input
                      id="analyst-note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Required for override or memory promote"
                      className="max-w-md"
                    />
                  </div>
                  <label className="flex cursor-pointer items-start gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-3.5 accent-[hsl(var(--primary))]"
                      checked={promoteLesson}
                      onChange={(e) => setPromoteLesson(e.target.checked)}
                      disabled={!note.trim()}
                    />
                    <span>
                      Promote note to institutional memory (Cognee) — explicit opt-in; never auto.
                    </span>
                  </label>
                </div>
              )}
            </div>
            {!overrideOpen ? (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Disposition actions">
                <Button
                  disabled={!rec || pending || Boolean(decided) || saved}
                  onClick={() => rec && submitDecision(rec, true)}
                >
                  Approve
                </Button>
                <Button
                  variant="outline"
                  disabled={!rec || pending || Boolean(decided)}
                  onClick={() => setOverrideOpen(true)}
                >
                  Override
                </Button>
                <Button
                  variant="secondary"
                  disabled={pending || Boolean(decided)}
                  onClick={() => submitDecision("FURTHER_INVESTIGATION", false)}
                >
                  Further investigation
                </Button>
              </div>
            ) : (
              <div className="flex min-w-[240px] flex-col gap-3">
                <fieldset className="space-y-2">
                  <legend className="tech-label text-[10px]">OVERRIDE_DISPOSITION</legend>
                  {(
                    [
                      ["ESCALATE", "Escalate"],
                      ["DISMISS", "Dismiss"],
                      ["FURTHER_INVESTIGATION", "Further investigation"],
                    ] as const
                  ).map(([value, label]) => (
                    <label
                      key={value}
                      className="flex cursor-pointer items-center gap-2 text-sm"
                    >
                      <input
                        type="radio"
                        name="override-disposition"
                        value={value}
                        checked={overrideChoice === value}
                        onChange={() => setOverrideChoice(value)}
                        className="size-3.5 accent-[hsl(var(--primary))]"
                      />
                      {label}
                    </label>
                  ))}
                </fieldset>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant={overrideChoice === "ESCALATE" ? "destructive" : "default"}
                    disabled={!note.trim() || pending}
                    onClick={() => submitDecision(overrideChoice, false)}
                  >
                    Confirm override
                  </Button>
                  <Button variant="ghost" onClick={() => setOverrideOpen(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
          {error && (
            <p className="mt-2 text-xs text-destructive" role="alert">
              {error}
            </p>
          )}
          <Snackbar
            open={Boolean(toast)}
            message={toast || ""}
            onDismiss={() => setToast(null)}
          />
        </div>
      </div>

      <aside className="hidden w-[300px] shrink-0 flex-col border-l bg-card xl:flex" style={{ height: "calc(100vh - 56px)" }}>
        <Tabs
          value={rightTab}
          onValueChange={(v) => setRightTab(v as "evidence" | "audit")}
          className="flex h-full flex-col"
        >
          <div className="border-b px-2 pt-2">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="evidence">Evidence ({inv.evidence?.length || 0})</TabsTrigger>
              <TabsTrigger value="audit">Audit ({inv.steps?.length || 0})</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent
            value="evidence"
            className="mt-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
          >
            <ScrollArea className="max-h-[42%] border-b">
              {(inv.evidence || []).map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setSelectedEvidence(e)}
                  className={cn(
                    "block w-full border-b px-3 py-2 text-left hover:bg-muted/50",
                    selectedEvidence?.id === e.id && "bg-muted"
                  )}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-data text-[11px] text-fact">[{e.id}]</span>
                    {evidenceKindBadge(e)}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs">{e.claim}</p>
                </button>
              ))}
              {!inv.evidence?.length && (
                <p className="p-3 text-sm text-muted-foreground">Evidence appears as tools run.</p>
              )}
            </ScrollArea>
            <div className="flex-1 overflow-y-auto p-3">
              {selectedEvidence ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-data text-xs text-fact">{selectedEvidence.id}</span>
                    {evidenceKindBadge(selectedEvidence)}
                  </div>
                  <p className="mt-2 text-sm font-medium">{selectedEvidence.claim}</p>
                  <pre className="mt-3 whitespace-pre-wrap rounded-md border bg-background p-2.5 font-data text-[11px] text-muted-foreground">
                    {selectedEvidence.excerpt}
                  </pre>
                  <dl className="mt-3 space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Collection</dt>
                      <dd className="font-data">{selectedEvidence.sourceCollection}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Verification</dt>
                      <dd>{selectedEvidence.verificationStatus}</dd>
                    </div>
                  </dl>
                  {selectedEvidence.url && (
                    <a
                      href={selectedEvidence.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-block text-sm text-fact underline"
                    >
                      Open source
                    </a>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Select an evidence ID.</p>
              )}
            </div>
          </TabsContent>

          <TabsContent
            value="audit"
            className="mt-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
          >
            <div className="flex items-center justify-between border-b px-3 py-2">
              <p className="text-xs text-muted-foreground">Regulatory timeline</p>
              <Button size="sm" variant="outline" onClick={exportAudit}>
                Export
              </Button>
            </div>
            <ScrollArea className="flex-1 p-3">
              <ol>
                {(inv.steps || []).map((s, i) => (
                  <li key={i} className="relative border-l pb-3 pl-3">
                    <span className="absolute -left-[3px] top-1.5 h-1.5 w-1.5 rounded-full bg-foreground" />
                    <p className="font-data text-[10px] text-muted-foreground">
                      {formatTs(s.timestamp as string)} · {s.agent || "system"}
                    </p>
                    <p className="font-data text-xs">{TOOL_LABELS[s.tool] || s.tool}</p>
                    <p className="mt-0.5 line-clamp-3 text-xs text-muted-foreground">
                      {s.outputSummary}
                    </p>
                  </li>
                ))}
                {!inv.steps?.length && (
                  <li className="text-sm text-muted-foreground">Audit trail fills as agents run.</li>
                )}
              </ol>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </aside>
    </div>
  );
}
