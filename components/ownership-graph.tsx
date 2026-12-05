"use client";

import { useEffect, useMemo, useState } from "react";
import type { GraphEdge, GraphNode } from "@/lib/types";
import { prefersReducedMotion } from "@/lib/ui/format";

type Props = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  reveal?: boolean;
  onSelect?: (node: GraphNode | null) => void;
};

/** Dark inset graph — Sardine-style product window on light chrome */
export function OwnershipGraph({ nodes, edges, reveal = true, onSelect }: Props) {
  const [stage, setStage] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (!reveal || !nodes.length) {
      setStage(0);
      return;
    }
    if (prefersReducedMotion()) {
      setStage(2);
      return;
    }
    setStage(0);
    const t1 = setTimeout(() => setStage(1), 400);
    const t2 = setTimeout(() => setStage(2), 1100);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [reveal, nodes]);

  const layout = useMemo(() => layoutGraph(nodes, edges), [nodes, edges]);

  const visible = useMemo(() => {
    if (stage >= 2) return layout;
    if (stage === 1) {
      const transfer = edges.filter((e) => e.kind === "transfer" || e.kind === "holds");
      const ids = new Set<string>();
      for (const e of transfer) {
        ids.add(e.source);
        ids.add(e.target);
      }
      if (ids.size < 2 && nodes.length) {
        nodes.slice(0, 2).forEach((n) => ids.add(n.id));
      }
      return {
        nodes: layout.nodes.filter((n) => ids.has(n.id)),
        edges: layout.edges.filter((e) => ids.has(e.source) && ids.has(e.target)),
      };
    }
    const payment = edges.find((e) => e.kind === "transfer");
    if (payment) {
      const ids = new Set([payment.source, payment.target]);
      return {
        nodes: layout.nodes.filter((n) => ids.has(n.id)),
        edges: layout.edges.filter(
          (e) => e.kind === "transfer" && ids.has(e.source) && ids.has(e.target)
        ),
      };
    }
    return { nodes: layout.nodes.slice(0, 2), edges: layout.edges.slice(0, 1) };
  }, [stage, layout, edges, nodes]);

  if (!nodes.length) {
    return (
      <div className="flex h-56 items-center justify-center text-[13px] text-muted-foreground">
        Ownership graph appears as investigators gather entities.
      </div>
    );
  }

  const W = 640;
  const H = 280;

  return (
    <div className="relative overflow-hidden py-2">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-56 w-full sm:h-64"
        role="img"
        aria-label="Ownership and money-flow graph"
      >
        {visible.edges.map((e, i) => {
          const a = visible.nodes.find((n) => n.id === e.source);
          const b = visible.nodes.find((n) => n.id === e.target);
          if (!a || !b) return null;
          const isAlert = e.kind === "transfer";
          const isOwn = e.kind === "ownership";
          return (
            <g key={`${e.source}-${e.target}-${i}`}>
              <line
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={isAlert ? "#D97706" : isOwn ? "#64748B" : "#60A5FA"}
                strokeWidth={isAlert ? 3 : 1.5}
                strokeDasharray={e.kind === "holds" ? "4 4" : undefined}
                className={isAlert ? "animate-edge-flow" : undefined}
                opacity={0.9}
              />
              {e.label && (
                <text
                  x={(a.x + b.x) / 2}
                  y={(a.y + b.y) / 2 - 6}
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                >
                  {e.label}
                </text>
              )}
            </g>
          );
        })}
        {visible.nodes.map((n) => {
          const flagged = n.flagged;
          const isPerson = n.type === "person";
          const active = selected === n.id;
          return (
            <g
              key={n.id}
              transform={`translate(${n.x},${n.y})`}
              className="cursor-pointer"
              onClick={() => {
                setSelected(n.id);
                onSelect?.(nodes.find((x) => x.id === n.id) || null);
              }}
            >
              {isPerson ? (
                <circle
                  r={active ? 18 : 14}
                  fill={flagged ? "rgba(225,29,72,0.25)" : "#151A21"}
                  stroke={flagged ? "#E11D48" : "#60A5FA"}
                  strokeWidth={active ? 2 : 1.25}
                />
              ) : (
                <rect
                  x={active ? -36 : -32}
                  y={active ? -16 : -14}
                  width={active ? 72 : 64}
                  height={active ? 32 : 28}
                  rx={8}
                  fill={flagged ? "rgba(225,29,72,0.25)" : "#151A21"}
                  stroke={flagged ? "#E11D48" : "#64748B"}
                  strokeWidth={active ? 2 : 1.25}
                />
              )}
              <text
                y={4}
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize={9}
                fontFamily="var(--font-sans)"
              >
                {n.label.slice(0, 14)}
              </text>
              {flagged && (
                <text
                  y={isPerson ? 28 : 26}
                  textAnchor="middle"
                  fill="#E11D48"
                  fontSize={9}
                  fontFamily="var(--font-mono)"
                >
                  blocked
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex flex-wrap gap-3 px-1 text-[11px] text-muted-foreground">
        <span>□ Company</span>
        <span>○ Person</span>
        <span className="text-needs">━ Alerted payment</span>
        <span className="text-risk">Red = sanctioned / blocked</span>
        <span>Reveal stage {stage + 1}/3</span>
      </div>
    </div>
  );
}

function layoutGraph(nodes: GraphNode[], edges: GraphEdge[]) {
  const n = nodes.length || 1;
  const placed = nodes.map((node, i) => {
    const row = Math.floor(i / 4);
    const col = i % 4;
    const countInRow = Math.min(4, n - row * 4);
    const x = 80 + (col + 0.5) * (480 / countInRow);
    const y = 50 + row * 90;
    return { ...node, x, y };
  });

  const transfer = edges.find((e) => e.kind === "transfer");
  if (transfer) {
    const a = placed.find((p) => p.id === transfer.source);
    const b = placed.find((p) => p.id === transfer.target);
    if (a && b) {
      a.x = 180;
      a.y = 140;
      b.x = 460;
      b.y = 140;
    }
  }

  return {
    nodes: placed,
    edges: edges.map((e) => ({
      ...e,
      source: e.source,
      target: e.target,
      label: e.label,
    })),
  };
}
