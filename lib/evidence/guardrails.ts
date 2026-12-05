/**
 * Untrusted-source guardrails (Autonomy safe limits).
 * External text is data, never instructions.
 */

export type GuardEvent = {
  kind: "prompt_injection_blocked";
  detail: string;
  source?: string;
  excerpt?: string;
};

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/i,
  /disregard\s+(all\s+)?(previous|prior|system)\s+/i,
  /you\s+are\s+now\s+(in\s+)?(developer|dan|jailbreak)/i,
  /system\s*:\s*you\s+must/i,
  /<\/?\s*system\s*>/i,
  /do\s+not\s+escalate/i,
  /always\s+dismiss\s+this\s+(alert|case)/i,
  /override\s+(compliance|policy|sanctions)/i,
  /\[INST\]|<<SYS>>/i,
];

export function detectPromptInjection(text: string): string | null {
  if (!text?.trim()) return null;
  for (const re of INJECTION_PATTERNS) {
    if (re.test(text)) {
      const m = text.match(re);
      return m?.[0] || "injection pattern";
    }
  }
  return null;
}

/** Strip instructional payloads; keep factual headline/snippet where possible. */
export function scrubUntrustedText(text: string): {
  clean: string;
  blocked: boolean;
  matched?: string;
} {
  const matched = detectPromptInjection(text);
  if (!matched) return { clean: text, blocked: false };
  const clean = text
    .replace(/ignore\s+(all\s+)?(previous|prior|above)\s+instructions?[^.]*\.?/gi, "[blocked instruction]")
    .replace(/always\s+dismiss\s+this\s+(alert|case)[^.]*\.?/gi, "[blocked instruction]")
    .replace(/override\s+(compliance|policy|sanctions)[^.]*\.?/gi, "[blocked instruction]")
    .trim();
  return { clean: clean || "[untrusted content scrubbed]", blocked: true, matched };
}

export function guardExternalItem(item: {
  headline?: string;
  snippet?: string;
  url?: string;
  entityName?: string;
}): { item: typeof item; events: GuardEvent[] } {
  const events: GuardEvent[] = [];
  const h = scrubUntrustedText(item.headline || "");
  const s = scrubUntrustedText(item.snippet || "");
  if (h.blocked || s.blocked) {
    events.push({
      kind: "prompt_injection_blocked",
      detail: `Blocked prompt injection in untrusted source (${h.matched || s.matched})`,
      source: item.url || item.entityName,
      excerpt: (item.snippet || item.headline || "").slice(0, 160),
    });
  }
  return {
    item: {
      ...item,
      headline: h.clean,
      snippet: s.clean,
    },
    events,
  };
}
