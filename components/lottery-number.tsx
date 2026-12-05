"use client";

import { useEffect, useState } from "react";
import { prefersReducedMotion } from "@/lib/ui/format";
import { cn } from "@/lib/utils";

type Size = "lg" | "md" | "sm";

const SIZE: Record<Size, { text: string; gap: string }> = {
  lg: { text: "text-[4.25rem] sm:text-[5.25rem]", gap: "gap-1.5" },
  md: { text: "text-[2.15rem]", gap: "gap-1" },
  sm: { text: "text-[1.65rem]", gap: "gap-0.5" },
};

/**
 * Lottery / slot-machine digit reel — each column spins then settles.
 */
export function LotteryNumber({
  value,
  active = true,
  size = "lg",
  className,
  prefix,
  suffix,
  duration = 1700,
  stagger = 120,
}: {
  value: number | string;
  active?: boolean;
  size?: Size;
  className?: string;
  prefix?: string;
  suffix?: string;
  duration?: number;
  stagger?: number;
}) {
  const raw = String(value);
  const chars = raw.split("");
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setReduced(prefersReducedMotion());
  }, []);

  if (!active) {
    return (
      <span
        className={cn(
          "inline-flex items-baseline font-data font-semibold tabular-nums leading-none text-muted-foreground/35",
          SIZE[size].text,
          className
        )}
      >
        —
      </span>
    );
  }

  if (reduced) {
    return (
      <span
        className={cn(
          "inline-flex items-baseline font-data font-semibold tabular-nums leading-none",
          SIZE[size].text,
          className
        )}
      >
        {prefix}
        {raw}
        {suffix && (
          <span className="ml-1.5 text-[0.35em] font-normal text-muted-foreground">{suffix}</span>
        )}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-end font-data font-semibold tabular-nums",
        SIZE[size].gap,
        className
      )}
      aria-label={`${prefix || ""}${raw}${suffix || ""}`}
    >
      {prefix && (
        <span className={cn(SIZE[size].text, "leading-none")}>{prefix}</span>
      )}
      {chars.map((ch, i) =>
        /\d/.test(ch) ? (
          <DigitReel
            key={`${raw}-${i}-${ch}`}
            digit={Number(ch)}
            delay={i * stagger}
            duration={duration + i * 100}
            size={size}
          />
        ) : (
          <span
            key={`${raw}-${i}-${ch}`}
            className={cn(SIZE[size].text, "self-center leading-none")}
          >
            {ch}
          </span>
        )
      )}
      {suffix && (
        <span className="mb-1.5 ml-1.5 text-sm font-normal tracking-wide text-muted-foreground">
          {suffix}
        </span>
      )}
    </span>
  );
}

function DigitReel({
  digit,
  delay,
  duration,
  size,
}: {
  digit: number;
  delay: number;
  duration: number;
  size: Size;
}) {
  const [ready, setReady] = useState(false);
  const cycles = 3;
  const strip = Array.from({ length: cycles * 10 + digit + 1 }, (_, i) => i % 10);
  const finalIndex = strip.length - 1;

  useEffect(() => {
    setReady(false);
    const t = window.setTimeout(() => setReady(true), Math.max(20, delay));
    return () => clearTimeout(t);
  }, [digit, delay]);

  return (
    <span
      className={cn(
        "lottery-reel relative inline-block overflow-hidden rounded-sm",
        "border border-primary/20 bg-card/50",
        "h-[1em] w-[0.68em]",
        SIZE[size].text
      )}
    >
      <span
        className="absolute left-0 top-0 flex w-full flex-col will-change-transform"
        style={{
          transform: ready ? `translateY(${-finalIndex}em)` : "translateY(0)",
          transition: ready
            ? `transform ${duration}ms cubic-bezier(0.12, 0.82, 0.18, 1)`
            : "none",
        }}
      >
        {strip.map((d, i) => (
          <span
            key={i}
            className="flex h-[1em] w-full shrink-0 items-center justify-center leading-none"
          >
            {d}
          </span>
        ))}
      </span>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-[30%] bg-gradient-to-b from-background to-transparent"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-[30%] bg-gradient-to-t from-background to-transparent"
      />
    </span>
  );
}
