"use client";

import { useEffect, useState } from "react";
import { VerdictChip } from "@/components/verdict-chip";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollReveal } from "@/components/scroll-reveal";

type Lesson = {
  memoryId: string;
  sourceAlertId: string;
  lesson: string;
  typology: string;
  cogneeReference?: string;
  influencedInvestigations?: string[];
};

type FeedbackRow = {
  _id: string;
  alertId: string;
  agentRecommendation: string;
  analystDecision: string;
  analystNote: string;
};

export function MemoryPanel() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [feedback, setFeedback] = useState<FeedbackRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/memory")
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Failed to load");
        setLessons(data.lessons || []);
        setFeedback(data.feedback || []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-20 pb-24 lg:space-y-28">
      <ScrollReveal>
        <div>
          <p className="tech-label text-primary/70">MEMORY</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Institutional memory</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Human-approved lessons in Cognee (with Mongo audit). Retrieved as context on later cases.
            Never treated as proof.
          </p>
        </div>
      </ScrollReveal>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <ScrollReveal index={1}>
        <div className="grid gap-16 lg:grid-cols-2 lg:gap-24">
          <section>
            <div className="flex items-center justify-between">
              <p className="tech-label">APPROVED_LESSONS</p>
              <Badge variant="secondary" className="font-data">
                {lessons.length}
              </Badge>
            </div>
            <div className="tech-rule mt-3" />
            {loading && <Skeleton className="mt-6 h-16 w-full" />}
            {!loading && !lessons.length && (
              <p className="mt-10 text-center text-sm text-muted-foreground">
                Empty. Promote a disposition note after a case.
              </p>
            )}
            <ul className="mt-6 divide-y divide-border/50">
              {lessons.map((l) => (
                <li key={l.memoryId} className="py-5">
                  <p className="font-data text-[11px] text-fact">
                    {l.memoryId}
                    {l.cogneeReference ? " · Cognee" : ""}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed">{l.lesson}</p>
                  <p className="mt-2 text-[11px] text-muted-foreground">From {l.sourceAlertId}</p>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <div className="flex items-center justify-between">
              <p className="tech-label">FEEDBACK_LEDGER</p>
              <Badge variant="secondary" className="font-data">
                {feedback.length}
              </Badge>
            </div>
            <div className="tech-rule mt-3" />
            {!loading && !feedback.length && (
              <p className="mt-10 text-center text-sm text-muted-foreground">
                Approve and override actions appear here.
              </p>
            )}
            <ul className="mt-6 divide-y divide-border/50">
              {feedback.map((f) => (
                <li key={f._id} className="py-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-data text-[11px] text-fact">{f.alertId}</span>
                    <VerdictChip verdict={f.agentRecommendation} />
                    <span className="text-muted-foreground">→</span>
                    <VerdictChip verdict={f.analystDecision} />
                  </div>
                  {f.analystNote && (
                    <p className="mt-2 text-sm text-muted-foreground">{f.analystNote}</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </ScrollReveal>
    </div>
  );
}
