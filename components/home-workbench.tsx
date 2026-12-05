"use client";

import { Suspense } from "react";
import { useSentinel } from "@/components/sentinel-provider";
import { ImpactView } from "@/components/impact-view";
import { AlertQueue } from "@/components/alert-queue";
import { TeamLeadView } from "@/components/team-lead-view";
import { Skeleton } from "@/components/ui/skeleton";

export function HomeWorkbench() {
  const { view } = useSentinel();

  if (view === "impact") return <ImpactView />;
  if (view === "lead") return <TeamLeadView />;
  return (
    <Suspense
      fallback={
        <div className="space-y-3">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <AlertQueue />
    </Suspense>
  );
}
