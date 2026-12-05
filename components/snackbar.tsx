"use client";

import { useEffect } from "react";
import { cn } from "@/lib/utils";

/** NN/g snackbar (toast): transient, nonmodal status confirmation. */
export function Snackbar({
  message,
  actionLabel,
  onAction,
  onDismiss,
  open,
}: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
  open: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(onDismiss, 4200);
    return () => clearTimeout(t);
  }, [open, onDismiss, message]);

  if (!open) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3",
        "rounded-sm border border-border bg-card px-4 py-3 shadow-lg",
        "font-data text-sm text-foreground"
      )}
    >
      <span>{message}</span>
      {actionLabel && onAction && (
        <button
          type="button"
          className="text-primary underline-offset-2 hover:underline"
          onClick={() => {
            onAction();
            onDismiss();
          }}
        >
          {actionLabel}
        </button>
      )}
      <button
        type="button"
        className="ml-1 text-muted-foreground hover:text-foreground"
        aria-label="Dismiss"
        onClick={onDismiss}
      >
        ×
      </button>
    </div>
  );
}
