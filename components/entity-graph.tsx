"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo } from "react";
import type { GraphEdge, GraphNode } from "@/lib/types";

const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-sm text-slate-500">
      Loading graph…
    </div>
  ),
});

type Props = {
  nodes: GraphNode[];
  edges: GraphEdge[];
};

export function EntityGraph({ nodes, edges }: Props) {
  const data = useMemo(() => {
    const gNodes = nodes.map((n) => ({
      id: n.id,
      name: n.label,
      flagged: !!n.flagged,
      type: n.type,
    }));
    const idSet = new Set(gNodes.map((n) => n.id));
    const links = edges
      .filter((e) => idSet.has(e.source) && idSet.has(e.target))
      .map((e) => ({
        source: e.source,
        target: e.target,
        label: e.label || e.kind,
        kind: e.kind,
      }));
    return { nodes: gNodes, links };
  }, [nodes, edges]);

  const paintNode = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const label = String(node.name || "");
      const fontSize = 12 / globalScale;
      const r = (node.flagged ? 7 : 5) / Math.sqrt(globalScale);
      ctx.beginPath();
      ctx.arc(node.x, node.y, r, 0, 2 * Math.PI);
      ctx.fillStyle = node.flagged ? "#f87171" : "#2dd4bf";
      ctx.fill();
      ctx.font = `${fontSize}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#cbd5e1";
      ctx.fillText(label.slice(0, 28), node.x, node.y + r + 1);
    },
    []
  );

  if (!nodes.length) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500">
        Entity graph will appear as the agent gathers evidence…
      </div>
    );
  }

  return (
    <ForceGraph2D
      graphData={data}
      backgroundColor="rgba(0,0,0,0)"
      nodeCanvasObject={paintNode}
      linkColor={(l) =>
        (l as { kind?: string }).kind === "transfer" ? "#64748b" : "#334155"
      }
      linkWidth={(l) => ((l as { kind?: string }).kind === "transfer" ? 2 : 1)}
      linkDirectionalArrowLength={4}
      linkDirectionalArrowRelPos={1}
      linkLabel={(l) => String((l as { label?: string }).label || "")}
      cooldownTicks={80}
    />
  );
}
