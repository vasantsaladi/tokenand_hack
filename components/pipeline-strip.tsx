const STEPS = [
  {
    id: "01",
    title: "Alert",
    detail: "TM rule flags a payment into the BSA/AML queue.",
    owner: "System",
  },
  {
    id: "02",
    title: "Enrich",
    detail: "Pull Mongo history, ownership graph, and prior lessons.",
    owner: "Mongo + Cognee",
  },
  {
    id: "03",
    title: "Risk ∥ Context",
    detail: "Two independent investigators draft competing views.",
    owner: "Gemini",
  },
  {
    id: "04",
    title: "Conflict",
    detail: "Reconcile disagreements; never invent missing facts.",
    owner: "Adjudicator",
  },
  {
    id: "05",
    title: "Hard rules",
    detail: "Sanctions / mandatory escalate cannot be overridden.",
    owner: "Compliance",
  },
  {
    id: "06",
    title: "Human",
    detail: "Analyst approves, overrides, or requests more info.",
    owner: "You",
  },
];

export function PipelineStrip({ boxed = true }: { boxed?: boolean }) {
  const body = (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="tech-label text-primary/70">PIPELINE</p>
          <p className="mt-2 max-w-xl text-base text-muted-foreground">
            What happens when you open a case — from intake flag to human disposition.
          </p>
        </div>
        <p className="font-data text-xs text-primary/70">RISK ∥ CONTEXT → HUMAN</p>
      </div>
      <div className="tech-rule mt-4" />
      <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.id} className="tech-panel-tight relative">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-data text-xs text-primary">{s.id}</p>
              <p className="font-data text-[10px] uppercase tracking-wider text-muted-foreground">
                {s.owner}
              </p>
            </div>
            <p className="mt-2 text-base font-semibold tracking-tight">{s.title}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.detail}</p>
            {i < STEPS.length - 1 && (
              <span
                className="absolute -right-2 top-1/2 hidden -translate-y-1/2 font-data text-primary/25 lg:block xl:hidden"
                aria-hidden
              />
            )}
          </li>
        ))}
      </ol>
    </>
  );

  return (
    <div aria-label="Investigation pipeline" className={boxed ? "tech-panel" : undefined}>
      {body}
    </div>
  );
}
