"use client";

import { Badge } from "@/components/ui/badge";

export function SponsorStrip({
  mongo = true,
  gemini = true,
  cognee = true,
}: {
  mongo?: boolean;
  gemini?: boolean;
  cognee?: boolean;
  compact?: boolean;
}) {
  const items = [
    { ok: mongo, name: "MongoDB Atlas", job: "Ownership graph, history, case store" },
    { ok: gemini, name: "Gemini", job: "Risk / Context drafts, adjudication" },
    { ok: cognee, name: "Cognee", job: "Approved lesson recall" },
  ];
  return (
    <div aria-label="Integrations">
      <p className="tech-label text-primary/70">STACK</p>
      <div className="tech-rule mt-3" />
      <ul className="mt-6 grid gap-8 sm:grid-cols-3">
        {items.map((it) => (
          <li key={it.name}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold tracking-tight">{it.name}</span>
              <Badge variant={it.ok ? "dismiss" : "pending"} className="font-data">
                {it.ok ? "up" : "off"}
              </Badge>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{it.job}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
