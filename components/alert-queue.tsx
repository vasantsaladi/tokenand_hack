"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSentinel } from "@/components/sentinel-provider";
import { VerdictChip } from "@/components/verdict-chip";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney, formatTs } from "@/lib/ui/format";
import { toVerdictUi, type VerdictUi } from "@/lib/ui/verdicts";
import type { Recommendation } from "@/lib/types";
import { LotteryNumber } from "@/components/lottery-number";
import { PipelineStrip } from "@/components/pipeline-strip";
import { ScrollReveal } from "@/components/scroll-reveal";
import { SponsorStrip } from "@/components/sponsor-strip";
import { DEMO_ALERTS } from "@/lib/ui/verdicts";
import { cn } from "@/lib/utils";

type AlertRow = {
  alertId: string;
  ruleTriggered: string;
  riskScore: number;
  status: string;
  amount: number;
  fromName: string;
  toName: string;
  scenarioExpected?: string;
  createdAt?: string;
  recommendation?: Recommendation;
  confidence?: number;
};

type SortKey = "amount" | "confidence" | "created" | "age";
type VerdictFilter = "all" | VerdictUi;

function statusLabel(row: AlertRow, decision?: { acceptedAgent: boolean }) {
  if (decision) return decision.acceptedAgent ? "Human-approved" : "Overridden";
  if (row.status === "investigating" || row.recommendation) return "Investigated";
  if (["dismissed", "escalated", "further_investigation"].includes(row.status)) {
    return "Investigated";
  }
  return "New";
}

function ageHours(createdAt?: string) {
  if (!createdAt) return 0;
  return Math.max(0, Math.round((Date.now() - new Date(createdAt).getTime()) / 3600000));
}

export function AlertQueue() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const demoAlert = searchParams.get("demoAlert");
  const { decisions } = useSentinel();

  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [stats, setStats] = useState<{ openAlerts?: number; totalAlerts?: number } | null>(null);
  const [health, setHealth] = useState<{
    mongo?: string;
    llm?: string;
    cognee?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [cursor, setCursor] = useState(0);
  const [q, setQ] = useState("");
  const [verdictFilter, setVerdictFilter] = useState<VerdictFilter>("all");
  const [sort, setSort] = useState<SortKey>("amount");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    fetch("/api/alerts")
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Failed to load");
        setAlerts(data.alerts || []);
        setStats(data.stats || null);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
    fetch("/api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => null);
  }, []);

  const enriched = useMemo(() => {
    return alerts.map((a) => {
      let recommendation = a.recommendation;
      if (a.status === "dismissed") recommendation = "DISMISS";
      if (a.status === "escalated") recommendation = "ESCALATE";
      if (a.status === "further_investigation") recommendation = "FURTHER_INVESTIGATION";
      return {
        ...a,
        recommendation,
        confidence: a.confidence ?? a.riskScore / 100,
      };
    });
  }, [alerts]);

  const filtered = useMemo(() => {
    let rows = enriched;
    if (verdictFilter !== "all") {
      rows = rows.filter((a) => toVerdictUi(a.recommendation) === verdictFilter);
    }
    if (q.trim()) {
      const s = q.toLowerCase();
      rows = rows.filter(
        (a) =>
          a.alertId.toLowerCase().includes(s) ||
          a.fromName.toLowerCase().includes(s) ||
          a.toName.toLowerCase().includes(s) ||
          a.ruleTriggered.toLowerCase().includes(s)
      );
    }
    return [...rows].sort((a, b) => {
      if (sort === "amount") return b.amount - a.amount;
      if (sort === "confidence") return (b.confidence || 0) - (a.confidence || 0);
      if (sort === "age") return ageHours(b.createdAt) - ageHours(a.createdAt);
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
  }, [enriched, verdictFilter, q, sort]);

  useEffect(() => setCursor(0), [filtered.length, verdictFilter, q]);

  useEffect(() => {
    if (!demoAlert || !filtered.length) return;
    const idx = filtered.findIndex((a) => a.alertId === demoAlert);
    if (idx >= 0) setCursor(idx);
  }, [demoAlert, filtered]);

  const investigate = useCallback(
    (alertId: string) => {
      setLoadingId(alertId);
      setError(null);
      startTransition(async () => {
        try {
          const res = await fetch(`/api/alerts/${alertId}/investigate`, { method: "POST" });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Investigation failed");
          router.push(`/investigations/${data.investigationId}`);
        } catch (e) {
          setError(e instanceof Error ? e.message : String(e));
          setLoadingId(null);
        }
      });
    },
    [router]
  );

  useEffect(() => {
    if (!demoAlert || loading || !filtered.length) return;
    if (!filtered.find((a) => a.alertId === demoAlert)) return;
    const key = `demo_auto_${demoAlert}`;
    if (typeof sessionStorage !== "undefined" && sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    investigate(demoAlert);
  }, [demoAlert, loading, filtered, investigate]);

  const selected = filtered[cursor];
  const needReview = enriched.filter(
    (a) => a.status === "open" || a.status === "investigating"
  ).length;
  const before = stats?.totalAlerts || enriched.length;
  const after = needReview;

  const breakdown = useMemo(() => {
    const byRule = new Map<string, number>();
    const byExpected = { DISMISS: 0, ESCALATE: 0, OTHER: 0 };
    for (const a of enriched) {
      byRule.set(a.ruleTriggered, (byRule.get(a.ruleTriggered) || 0) + 1);
      if (a.scenarioExpected === "DISMISS") byExpected.DISMISS += 1;
      else if (a.scenarioExpected === "ESCALATE" || a.scenarioExpected === "BORDERLINE")
        byExpected.ESCALATE += 1;
      else byExpected.OTHER += 1;
    }
    return {
      rules: [...byRule.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5),
      byExpected,
      investigated: enriched.filter((a) => a.recommendation).length,
      highValue: enriched.filter((a) => a.amount >= 50000).length,
    };
  }, [enriched]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "j" || e.key === "J") {
        e.preventDefault();
        setCursor((c) => Math.min(filtered.length - 1, c + 1));
      } else if (e.key === "k" || e.key === "K") {
        e.preventDefault();
        setCursor((c) => Math.max(0, c - 1));
      } else if ((e.key === "Enter" || e.key === "i" || e.key === "I") && selected) {
        e.preventDefault();
        investigate(selected.alertId);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtered.length, selected, investigate]);

  const startDemoCase = (alertId: string) => {
    investigate(alertId);
  };

  return (
    <div className="space-y-16 pb-24 lg:space-y-20">
      <ScrollReveal>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="tech-label text-primary/70">INTAKE / TM</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight">Alert queue</h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
              Transaction-monitoring intake for BSA/AML analysts. Open a case to run competing Risk
              and Context investigators, then approve or override the adjudicated disposition.
            </p>
            <p className="mt-4 font-data text-base text-primary">
              {before === after
                ? `${after} alerts need review`
                : `${before} → ${after} need review`}
            </p>
          </div>
          <div className="tech-panel-tight space-y-2 font-data text-xs text-muted-foreground">
            <p className="tech-label text-primary/70">KEYS</p>
            <p>
              <span className="text-primary">J / K</span> move ·{" "}
              <span className="text-primary">ENTER</span> open
            </p>
            <p>Double-click a row to investigate</p>
          </div>
        </div>
      </ScrollReveal>

      <ScrollReveal index={1}>
        <section className="tech-panel">
          <p className="tech-label">QUEUE_SNAPSHOT</p>
          <div className="tech-rule mt-3" />
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="tech-panel-tight">
              <p className="tech-label">OPEN</p>
              <div className="mt-3">
                <LotteryNumber
                  key={`open-${after}`}
                  value={after}
                  active={!loading}
                  size="md"
                  className="text-primary"
                />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">Still need a human</p>
            </div>
            <div className="tech-panel-tight">
              <p className="tech-label">INVESTIGATED</p>
              <div className="mt-3">
                <LotteryNumber
                  key={`inv-${breakdown.investigated}`}
                  value={breakdown.investigated}
                  active={!loading}
                  size="md"
                />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">Agent disposition present</p>
            </div>
            <div className="tech-panel-tight">
              <p className="tech-label">HIGH_VALUE</p>
              <div className="mt-3">
                <LotteryNumber
                  key={`hv-${breakdown.highValue}`}
                  value={breakdown.highValue}
                  active={!loading}
                  size="md"
                />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">≥ $50k amount</p>
            </div>
            <div className="tech-panel-tight">
              <p className="tech-label">HELD_OUT_TP</p>
              <div className="mt-3">
                <LotteryNumber
                  key={`tp-${breakdown.byExpected.ESCALATE}`}
                  value={breakdown.byExpected.ESCALATE}
                  active={!loading}
                  size="md"
                  className="text-risk"
                />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">Expected escalate (eval only)</p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="tech-panel-tight">
              <p className="tech-label">EXPECTED_DISMISS</p>
              <p className="mt-2 font-data text-2xl">{breakdown.byExpected.DISMISS}</p>
              <p className="mt-1 text-sm text-muted-foreground">Seeded FP / legitimate</p>
            </div>
            <div className="tech-panel-tight">
              <p className="tech-label">EXPECTED_ESCALATE</p>
              <p className="mt-2 font-data text-2xl text-risk">{breakdown.byExpected.ESCALATE}</p>
              <p className="mt-1 text-sm text-muted-foreground">Seeded TP / borderline</p>
            </div>
            <div className="tech-panel-tight">
              <p className="tech-label">OTHER / MIXED</p>
              <p className="mt-2 font-data text-2xl">{breakdown.byExpected.OTHER}</p>
              <p className="mt-1 text-sm text-muted-foreground">No held-out label</p>
            </div>
          </div>
        </section>
      </ScrollReveal>

      <ScrollReveal index={2}>
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <PipelineStrip />
          <section className="tech-panel">
            <p className="tech-label text-primary/70">HOW_TO_WORK</p>
            <div className="tech-rule mt-3" />
            <ol className="mt-5 space-y-4">
              <li className="flex gap-3">
                <span className="font-data text-primary">01</span>
                <div>
                  <p className="text-base font-medium">Pick an alert</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Prefer high value or held-out TP for the demo path.
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <span className="font-data text-primary">02</span>
                <div>
                  <p className="text-base font-medium">Open the case</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Risk and Context run in parallel; watch the debate.
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <span className="font-data text-primary">03</span>
                <div>
                  <p className="text-base font-medium">Decide</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Approve, override, or further investigation — optional memory promote.
                  </p>
                </div>
              </li>
            </ol>
            <div className="mt-6 space-y-2">
              <p className="tech-label">QUICK_OPEN</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => startDemoCase(DEMO_ALERTS.dismiss)}
                  disabled={pending}
                >
                  Payroll (dismiss)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => startDemoCase(DEMO_ALERTS.escalate)}
                  disabled={pending}
                >
                  Layering (escalate)
                </Button>
              </div>
            </div>
          </section>
        </div>
      </ScrollReveal>

      <ScrollReveal index={3}>
        <section className="tech-panel">
          <p className="tech-label">FILTERS</p>
          <div className="tech-rule mt-3" />
          <div className="mt-5 flex flex-wrap items-end gap-4">
            <div className="min-w-[200px] max-w-md flex-1 space-y-1.5">
              <Label htmlFor="queue-search" className="tech-label">
                SEARCH
              </Label>
              <Input
                id="queue-search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Alert, customer, rule"
                className="bg-background"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="queue-verdict" className="tech-label">
                VERDICT
              </Label>
              <Select
                value={verdictFilter}
                onValueChange={(v) => setVerdictFilter(v as VerdictFilter)}
              >
                <SelectTrigger id="queue-verdict" className="w-[180px] bg-background">
                  <SelectValue placeholder="Verdict" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All verdicts</SelectItem>
                  <SelectItem value="DISMISS">Dismiss</SelectItem>
                  <SelectItem value="ESCALATE">Escalate</SelectItem>
                  <SelectItem value="FURTHER_INVESTIGATION">Further investigation</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="queue-sort" className="tech-label">
                SORT
              </Label>
              <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
                <SelectTrigger id="queue-sort" className="w-[140px] bg-background">
                  <SelectValue placeholder="Sort" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="amount">Amount</SelectItem>
                  <SelectItem value="confidence">Confidence</SelectItem>
                  <SelectItem value="age">Age</SelectItem>
                  <SelectItem value="created">Received</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="pb-2 font-data text-xs text-muted-foreground">
              Showing {filtered.length} / {enriched.length}
            </p>
          </div>
        </section>
      </ScrollReveal>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <ScrollReveal index={4}>
      <div className="tech-panel">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="tech-label">QUEUE</p>
            <p className="mt-2 text-base text-muted-foreground">
              Agent recommendation shown when investigated. Human decision is recorded on the case.
            </p>
          </div>
          {selected && (
            <Button size="sm" onClick={() => investigate(selected.alertId)} disabled={pending}>
              Open selected
            </Button>
          )}
        </div>
        <div className="tech-rule mb-4" />
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="h-10 px-3">Alert ID</TableHead>
              <TableHead className="h-10 px-3">Type</TableHead>
              <TableHead className="h-10 px-3">Customer</TableHead>
              <TableHead className="h-10 px-3">Amount</TableHead>
              <TableHead className="h-10 px-3">Age</TableHead>
              <TableHead className="h-10 px-3">Agent</TableHead>
              <TableHead className="h-10 px-3">Human</TableHead>
              <TableHead className="h-10 px-3">Conf.</TableHead>
              <TableHead className="h-10 px-3">Status</TableHead>
              <TableHead className="h-10 px-3" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading &&
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 10 }).map((__, j) => (
                    <TableCell key={j} className="px-3">
                      <Skeleton className="h-3 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            {!loading && !filtered.length && (
              <TableRow>
                <TableCell colSpan={10} className="h-24 text-center text-muted-foreground">
                  No alerts match these filters.
                </TableCell>
              </TableRow>
            )}
            {!loading &&
              filtered.map((a, i) => {
                const active = i === cursor;
                const human = decisions[a.alertId];
                return (
                  <TableRow
                    key={a.alertId}
                    data-state={active ? "selected" : undefined}
                    tabIndex={0}
                    onClick={() => setCursor(i)}
                    onDoubleClick={() => investigate(a.alertId)}
                    className={cn(
                      "cursor-pointer",
                      demoAlert === a.alertId && "ring-1 ring-inset ring-primary"
                    )}
                  >
                    <TableCell className="px-3">
                      <span className="font-data text-xs text-fact">{a.alertId}</span>
                    </TableCell>
                    <TableCell className="max-w-[160px] truncate px-3 text-muted-foreground">
                      {a.ruleTriggered}
                    </TableCell>
                    <TableCell className="px-3">
                      <span>{a.fromName}</span>
                      <span className="mx-1 text-muted-foreground">→</span>
                      <span>{a.toName}</span>
                    </TableCell>
                    <TableCell className="px-3">
                      <span className="font-data font-medium">{formatMoney(a.amount)}</span>
                    </TableCell>
                    <TableCell className="px-3 font-data text-xs text-muted-foreground">
                      {ageHours(a.createdAt)}h
                    </TableCell>
                    <TableCell className="px-3">
                      <VerdictChip verdict={a.recommendation} />
                    </TableCell>
                    <TableCell className="px-3">
                      {human ? <VerdictChip verdict={human.decision} /> : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="px-3 font-data text-muted-foreground">
                      {a.recommendation ? `${Math.round((a.confidence || 0) * 100)}%` : "—"}
                    </TableCell>
                    <TableCell className="px-3 text-muted-foreground">
                      {statusLabel(a, human)}
                    </TableCell>
                    <TableCell className="px-3 text-right">
                      <Button
                        size="sm"
                        disabled={pending && loadingId === a.alertId}
                        onClick={(e) => {
                          e.stopPropagation();
                          investigate(a.alertId);
                        }}
                      >
                        {loadingId === a.alertId ? "…" : "Open"}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
          </TableBody>
        </Table>
        <div className="tech-rule mt-2" />
      </div>
      </ScrollReveal>

      <ScrollReveal index={5}>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="tech-panel">
            <p className="tech-label">TOP_RULES</p>
            <div className="tech-rule mt-3" />
            <ul className="mt-5 space-y-3">
              {breakdown.rules.map(([rule, n]) => (
                <li key={rule} className="flex justify-between gap-4 text-base">
                  <span className="truncate text-muted-foreground">{rule}</span>
                  <span className="font-data text-primary">{n}</span>
                </li>
              ))}
              {!breakdown.rules.length && (
                <li className="text-base text-muted-foreground">No alerts loaded.</li>
              )}
            </ul>
          </div>
          <div className="tech-panel">
            <p className="tech-label">DISPOSITIONS</p>
            <div className="tech-rule mt-3" />
            <ul className="mt-5 space-y-4">
              <li className="tech-panel-tight">
                <VerdictChip verdict="DISMISS" />
                <p className="mt-2 text-sm text-muted-foreground">
                  Verified legitimate explanation; no mandatory escalate rule fired.
                </p>
              </li>
              <li className="tech-panel-tight">
                <VerdictChip verdict="FURTHER_INVESTIGATION" />
                <p className="mt-2 text-sm text-muted-foreground">
                  Incomplete evidence or unresolved Risk vs Context conflict.
                </p>
              </li>
              <li className="tech-panel-tight">
                <VerdictChip verdict="ESCALATE" />
                <p className="mt-2 text-sm text-muted-foreground">
                  Substantive AML concern or compliance hard rule (e.g. sanctions).
                </p>
              </li>
            </ul>
          </div>
        </div>
      </ScrollReveal>

      <ScrollReveal index={6}>
        <div className="tech-panel">
          <SponsorStrip
            mongo={health?.mongo === "up"}
            gemini={health?.llm === "configured"}
            cognee={health?.cognee === "up"}
          />
        </div>
      </ScrollReveal>

      <p className="font-data text-[11px] text-muted-foreground">
        RCVD · {formatTs(selected?.createdAt)}
      </p>
    </div>
  );
}
