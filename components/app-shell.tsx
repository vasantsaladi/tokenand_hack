"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BackToTop } from "@/components/back-to-top";
import {
  ChartColumn,
  ClipboardList,
  Layers,
  Play,
  Square,
  Users,
} from "lucide-react";
import { useSentinel, type Role, type ViewId } from "@/components/sentinel-provider";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { DEMO_ALERTS } from "@/lib/ui/verdicts";

const ROLES: { id: Role; label: string; short: string }[] = [
  { id: "executive", label: "Executive", short: "EX" },
  { id: "analyst", label: "Analyst", short: "AN" },
  { id: "lead", label: "Team lead", short: "TL" },
];

const NAV: {
  id: ViewId;
  label: string;
  href?: string;
  icon: React.ReactNode;
}[] = [
  { id: "queue", label: "Alert queue", icon: <ClipboardList className="h-[18px] w-[18px]" /> },
  {
    id: "memory",
    label: "Memory",
    href: "/memory",
    icon: <Layers className="h-[18px] w-[18px]" />,
  },
  { id: "impact", label: "Evaluation", icon: <ChartColumn className="h-[18px] w-[18px]" /> },
  { id: "lead", label: "Ops health", icon: <Users className="h-[18px] w-[18px]" /> },
];

const DEMO_STEPS = ["Metrics", "Payroll", "Layering", "Memory", "Close"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    role,
    setRole,
    view,
    setView,
    demoStep,
    demoActive,
    startDemo,
    nextDemo,
    stopDemo,
  } = useSentinel();
  const [health, setHealth] = useState<{
    mongo?: string;
    llm?: string;
    cognee?: string;
  } | null>(null);
  const [clock, setClock] = useState("");
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => null);
  }, []);

  useEffect(() => {
    const tick = () =>
      setClock(
        new Date().toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (demoStep === null) return;
    if (demoStep === 0 || demoStep === 4) {
      setRole("executive");
      setView("impact");
      if (pathname !== "/") router.push("/");
    } else if (demoStep === 1) {
      setRole("analyst");
      setView("queue");
      router.push(`/?demoAlert=${DEMO_ALERTS.dismiss}`);
    } else if (demoStep === 2) {
      setRole("analyst");
      setView("queue");
      router.push(`/?demoAlert=${DEMO_ALERTS.escalate}`);
    } else if (demoStep === 3) {
      setRole("analyst");
      setView("memory");
      router.push("/memory");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoStep]);

  const onCase = pathname.startsWith("/investigations/");

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="flex w-14 shrink-0 flex-col items-center border-r border-sidebar-border bg-sidebar py-3">
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              href="/"
              onClick={() => setView(role === "executive" ? "impact" : "queue")}
              className="mb-4 flex h-9 w-9 items-center justify-center rounded-sm border border-primary/40 font-data text-sm font-bold text-primary shadow-[0_0_10px_rgba(0,224,255,0.2)]"
              aria-label="Sentinel home"
            >
              S
            </Link>
          </TooltipTrigger>
          <TooltipContent side="right">Sentinel</TooltipContent>
        </Tooltip>

        <nav className="flex flex-1 flex-col items-center gap-1" aria-label="Primary">
          {NAV.map((item) => {
            const active = item.href
              ? pathname.startsWith(item.href)
              : !onCase && view === item.id && pathname === "/";
            const className = cn(
              "flex h-10 w-10 items-center justify-center rounded-sm transition-colors",
              active
                ? "border border-primary/50 bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-sidebar-accent hover:text-primary"
            );
            const control = item.href ? (
              <Link
                href={item.href}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={className}
              >
                {item.icon}
              </Link>
            ) : (
              <button
                type="button"
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={className}
                onClick={() => {
                  setView(item.id);
                  if (pathname !== "/") router.push("/");
                }}
              >
                {item.icon}
              </button>
            );
            return (
              <Tooltip key={item.id}>
                <TooltipTrigger asChild>{control}</TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            );
          })}
          {onCase && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  href="/"
                  aria-label="Back to queue"
                  className="mt-1 flex h-10 w-10 items-center justify-center rounded-sm text-muted-foreground hover:bg-sidebar-accent hover:text-primary"
                  onClick={() => setView("queue")}
                >
                  <ClipboardList className="h-[18px] w-[18px]" />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right">Back to queue</TooltipContent>
            </Tooltip>
          )}
        </nav>

        <div className="flex flex-col items-center gap-1">
          {ROLES.map((r) => (
            <Tooltip key={r.id}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={r.label}
                  aria-pressed={role === r.id}
                  onClick={() => {
                    setRole(r.id);
                    if (pathname !== "/") router.push("/");
                  }}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-sm font-data text-[9px] font-medium transition-colors",
                    role === r.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-sidebar-accent hover:text-primary"
                  )}
                >
                  {r.short}
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">{r.label}</TooltipContent>
            </Tooltip>
          ))}

          <Separator className="my-2 w-6 bg-border" />

          <Tooltip>
            <TooltipTrigger asChild>
              <span
                className={cn(
                  "mb-1 h-1.5 w-1.5 rounded-full",
                  health?.mongo === "up" ? "bg-context hud-live" : "bg-risk"
                )}
                aria-label={
                  health?.mongo === "up" ? "Systems connected" : "Systems degraded"
                }
              />
            </TooltipTrigger>
            <TooltipContent side="right">
              {health?.mongo === "up" ? "Atlas" : "Atlas down"} ·{" "}
              {health?.llm === "configured" ? "Gemini" : "Heuristic"} ·{" "}
              {health?.cognee === "up" ? "Cognee" : "Cognee off"}
            </TooltipContent>
          </Tooltip>

          {demoActive ? (
            <div className="flex flex-col items-center gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon"
                    className="h-9 w-9"
                    onClick={nextDemo}
                    aria-label="Next demo step"
                  >
                    <Play className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  {demoStep !== null
                    ? `${(demoStep as number) + 1}/5 ${DEMO_STEPS[demoStep]}`
                    : "Next"}
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={stopDemo}
                    aria-label="Stop demo"
                  >
                    <Square className="h-3 w-3" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">Stop demo</TooltipContent>
              </Tooltip>
            </div>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="icon" className="h-9 w-9" onClick={startDemo} aria-label="Start demo">
                  <Play className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">Demo</TooltipContent>
            </Tooltip>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 items-center justify-between border-b bg-card/80 px-5">
          <div className="flex items-center gap-3">
            <span className="tech-label text-primary/80">SYS</span>
            <div>
              <p className="font-data text-[13px] font-medium tracking-wide">
                {onCase
                  ? "CASE_WORKSPACE"
                  : view === "impact"
                    ? "METRICS"
                    : view === "lead"
                      ? "OPS_HEALTH"
                      : view === "memory" || pathname.startsWith("/memory")
                        ? "MEMORY"
                        : "ALERT_QUEUE"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Risk ∥ Context → adjudicate → human
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 font-data text-[11px] text-muted-foreground">
            <span className="hidden sm:inline">
              <span className="text-primary/70">UTC</span> {clock || "--:--:--"}
            </span>
            <span className="text-primary">SENTINEL</span>
          </div>
        </header>
        <main
          ref={mainRef}
          className={cn(
            "relative flex-1",
            onCase ? "overflow-hidden" : "overflow-auto px-5 py-8 lg:px-10 lg:py-12"
          )}
        >
          {children}
          {!onCase && <BackToTop scrollRef={mainRef} />}
        </main>
      </div>
    </div>
  );
}
