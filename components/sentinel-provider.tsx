"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { MetricsSource } from "@/lib/ui/demo-metrics";
import type { Recommendation } from "@/lib/types";

export type Role = "executive" | "analyst" | "lead";
export type ViewId = "impact" | "queue" | "lead" | "memory";
export type DemoStep = 0 | 1 | 2 | 3 | 4 | null;

export type HumanDecision = {
  alertId: string;
  decision: Recommendation;
  note?: string;
  at: string;
  acceptedAgent: boolean;
};

type Ctx = {
  role: Role;
  setRole: (r: Role) => void;
  view: ViewId;
  setView: (v: ViewId) => void;
  source: MetricsSource;
  setSource: (s: MetricsSource) => void;
  minutesPerReview: number;
  setMinutesPerReview: (n: number) => void;
  demoStep: DemoStep;
  demoActive: boolean;
  startDemo: () => void;
  nextDemo: () => void;
  stopDemo: () => void;
  decisions: Record<string, HumanDecision>;
  recordDecision: (d: HumanDecision) => void;
  evalRunning: boolean;
  setEvalRunning: (v: boolean) => void;
  evalDone: boolean;
  setEvalDone: (v: boolean) => void;
};

const SentinelCtx = createContext<Ctx | null>(null);

const ROLE_DEFAULT_VIEW: Record<Role, ViewId> = {
  executive: "impact",
  analyst: "queue",
  lead: "lead",
};

export function SentinelProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<Role>("analyst");
  const [view, setView] = useState<ViewId>("queue");
  const [source, setSource] = useState<MetricsSource>("synthetic");
  const [minutesPerReview, setMinutesPerReview] = useState(45);
  const [demoStep, setDemoStep] = useState<DemoStep>(null);
  const [decisions, setDecisions] = useState<Record<string, HumanDecision>>({});
  const [evalRunning, setEvalRunning] = useState(false);
  const [evalDone, setEvalDone] = useState(false);

  const setRole = useCallback((r: Role) => {
    setRoleState(r);
    setView(ROLE_DEFAULT_VIEW[r]);
  }, []);

  const startDemo = useCallback(() => {
    setDemoStep(0);
    setRoleState("executive");
    setView("impact");
    setSource("demo");
    setEvalDone(true);
  }, []);

  const nextDemo = useCallback(() => {
    setDemoStep((s) => {
      if (s === null) return 0;
      if (s >= 4) return null;
      return (s + 1) as DemoStep;
    });
  }, []);

  const stopDemo = useCallback(() => setDemoStep(null), []);

  const recordDecision = useCallback((d: HumanDecision) => {
    setDecisions((prev) => ({ ...prev, [d.alertId]: d }));
  }, []);

  const value = useMemo(
    () => ({
      role,
      setRole,
      view,
      setView,
      source,
      setSource,
      minutesPerReview,
      setMinutesPerReview,
      demoStep,
      demoActive: demoStep !== null,
      startDemo,
      nextDemo,
      stopDemo,
      decisions,
      recordDecision,
      evalRunning,
      setEvalRunning,
      evalDone,
      setEvalDone,
    }),
    [
      role,
      setRole,
      view,
      source,
      minutesPerReview,
      demoStep,
      startDemo,
      nextDemo,
      stopDemo,
      decisions,
      recordDecision,
      evalRunning,
      evalDone,
    ]
  );

  return <SentinelCtx.Provider value={value}>{children}</SentinelCtx.Provider>;
}

export function useSentinel() {
  const ctx = useContext(SentinelCtx);
  if (!ctx) throw new Error("useSentinel outside provider");
  return ctx;
}
