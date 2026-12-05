"use client";

import { useEffect, useState, type RefObject } from "react";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** NN/g back-to-top: floating control for long scroll pages. */
export function BackToTop({
  scrollRef,
}: {
  scrollRef?: RefObject<HTMLElement | null>;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = scrollRef?.current ?? null;
    const target: HTMLElement | Window = el || window;
    const readTop = () => (el ? el.scrollTop : window.scrollY);

    const onScroll = () => setVisible(readTop() > 480);
    onScroll();
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => target.removeEventListener("scroll", onScroll);
  }, [scrollRef]);

  if (!visible) return null;

  return (
    <Button
      size="icon"
      variant="secondary"
      className={cn(
        "fixed bottom-6 right-6 z-40 h-10 w-10 border-primary/40 shadow-md",
        "bg-card/95 backdrop-blur-sm"
      )}
      aria-label="Back to top"
      onClick={() => {
        const el = scrollRef?.current;
        if (el) el.scrollTo({ top: 0, behavior: "smooth" });
        else window.scrollTo({ top: 0, behavior: "smooth" });
      }}
    >
      <ArrowUp className="h-4 w-4" />
    </Button>
  );
}
