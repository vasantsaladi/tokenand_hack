import { Badge } from "@/components/ui/badge";
import { verdictIcon, verdictLabel, toVerdictUi } from "@/lib/ui/verdicts";
import type { Recommendation } from "@/lib/types";
import { cn } from "@/lib/utils";

export function VerdictChip({
  verdict,
  size = "sm",
}: {
  verdict?: Recommendation | string | null;
  size?: "sm" | "lg";
}) {
  const ui = toVerdictUi(verdict as Recommendation);
  const sizeCls = size === "lg" ? "px-3 py-1 text-[13px]" : "";

  if (!ui) {
    return (
      <Badge variant="pending" className={cn("font-data", sizeCls)}>
        Pending
      </Badge>
    );
  }

  const variant =
    ui === "DISMISS"
      ? "dismiss"
      : ui === "ESCALATE"
        ? "escalate"
        : "needs";

  return (
    <Badge variant={variant} className={cn("font-data", sizeCls)} title={verdictLabel(ui)}>
      <span aria-hidden>{verdictIcon(ui)}</span>
      <span>{verdictLabel(ui)}</span>
    </Badge>
  );
}
