"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { prefersReducedMotion } from "@/lib/ui/format";

type Props = {
  children: ReactNode;
  className?: string;
  delay?: number;
  /** stagger index for cascade */
  index?: number;
};

export function ScrollReveal({ children, className, delay = 0, index = 0 }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      setOn(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setOn(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const ms = delay + index * 110;

  return (
    <div
      ref={ref}
      className={cn("reveal", on && "reveal-on", className)}
      style={{ transitionDelay: on ? `${ms}ms` : undefined }}
    >
      {children}
    </div>
  );
}
