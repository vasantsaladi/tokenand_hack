"use client";

import { usePathname } from "next/navigation";
import { useSentinel } from "@/components/sentinel-provider";
import { Badge } from "@/components/ui/badge";

const CUES: Record<number, string> = {
  0: "Metrics: show queue compression and true positives kept.",
  1: "Payroll case: debate, then Approve dismiss.",
  2: "Layering case: tug-of-war, ownership graph, mandatory escalate.",
  3: "Memory: Cognee lessons inform later cases; they do not prove them.",
  4: "Back to metrics. Close.",
};

export function DemoCoach() {
  const pathname = usePathname();
  const { demoActive, demoStep } = useSentinel();
  if (!demoActive || demoStep === null) return null;
  if (pathname.startsWith("/investigations/")) return null;
  const cue = CUES[demoStep];
  if (!cue) return null;

  return (
    <div className="mb-8 flex flex-wrap items-center gap-3 border-b border-border/60 pb-4 text-sm">
      <Badge variant="outline" className="font-data">
        Demo {(demoStep as number) + 1}/5
      </Badge>
      <span className="text-muted-foreground">{cue}</span>
    </div>
  );
}
