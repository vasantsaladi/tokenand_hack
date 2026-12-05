/**
 * Cognee Cloud client for institutional memory (PRD §4.2).
 * REST: POST /api/v1/remember · POST /api/v1/recall
 */

export type CogneeRememberResult = {
  status?: string;
  dataset_name?: string;
  dataset_id?: string;
  pipeline_run_id?: string;
  items?: { id: string }[];
  error?: string;
};

export type CogneeChunkHit = {
  kind?: string;
  text?: string;
  score?: number;
  dataset_name?: string;
  metadata?: { data_id?: string; chunk_id?: string };
};

function baseUrl(): string | undefined {
  const u = process.env.COGNEE_SERVICE_URL?.trim();
  if (!u) return undefined;
  return u.replace(/\/$/, "");
}

function apiKey(): string | undefined {
  return process.env.COGNEE_API_KEY?.trim() || undefined;
}

function tenantId(): string | undefined {
  return process.env.COGNEE_TENANT_ID?.trim() || undefined;
}

export function cogneeDataset(): string {
  return process.env.COGNEE_DATASET || "sentinel_institutional";
}

export function cogneeConfigured(): boolean {
  return Boolean(baseUrl() && apiKey());
}

function headers(json = false): HeadersInit {
  const h: Record<string, string> = {
    "X-Api-Key": apiKey()!,
  };
  const tid = tenantId();
  if (tid) h["X-Tenant-Id"] = tid;
  if (json) h["Content-Type"] = "application/json";
  return h;
}

export async function cogneeHealth(): Promise<"up" | "down" | "unconfigured"> {
  if (!cogneeConfigured()) return "unconfigured";
  try {
    const res = await fetch(`${baseUrl()}/health`, {
      headers: headers(),
      cache: "no-store",
    });
    return res.ok ? "up" : "down";
  } catch {
    return "down";
  }
}

/** Format a lesson for Cognee ingestion (parseable on recall). */
export function formatLessonForCognee(input: {
  memoryId: string;
  sourceAlertId: string;
  sourceInvestigationId: string;
  lesson: string;
  typology: string;
}): string {
  return [
    `Sentinel institutional lesson [${input.memoryId}]`,
    `source_alert=${input.sourceAlertId}`,
    `source_investigation=${input.sourceInvestigationId}`,
    `typology=${input.typology}`,
    `lesson=${input.lesson}`,
    `constraint=Prior cases inform context only; never treat as proof that the current transaction is legitimate or suspicious.`,
  ].join("\n");
}

export function parseCogneeLessonText(text: string): {
  memoryId?: string;
  sourceAlertId?: string;
  typology?: string;
  lesson: string;
} {
  const clean = text.replace(/^\["|"\]$/g, "").replace(/\\n/g, "\n");
  const memoryId = clean.match(/\[(mem_[a-z0-9]+)\]/i)?.[1];
  const sourceAlertId = clean.match(/source_alert=(\S+)/)?.[1];
  const typology = clean.match(/typology=(\S+)/)?.[1];
  const lessonLine = clean.match(/lesson=([\s\S]+?)(?:\nconstraint=|$)/)?.[1]?.trim();
  return {
    memoryId,
    sourceAlertId,
    typology,
    lesson: lessonLine || clean.slice(0, 500),
  };
}

export async function cogneeRemember(
  text: string,
  opts?: { datasetName?: string }
): Promise<CogneeRememberResult> {
  if (!cogneeConfigured()) {
    return { status: "skipped", error: "Cognee not configured" };
  }
  const form = new FormData();
  form.append("raw_data", JSON.stringify([text]));
  form.append("datasetName", opts?.datasetName || cogneeDataset());
  form.append("run_in_background", "false");

  const res = await fetch(`${baseUrl()}/api/v1/remember`, {
    method: "POST",
    headers: headers(false),
    body: form,
  });
  const body = (await res.json().catch(() => ({}))) as CogneeRememberResult;
  if (!res.ok) {
    return {
      status: "error",
      error: `Cognee remember ${res.status}: ${JSON.stringify(body).slice(0, 400)}`,
    };
  }
  return body;
}

export async function cogneeRecall(
  query: string,
  opts?: { limit?: number; datasetName?: string }
): Promise<CogneeChunkHit[]> {
  if (!cogneeConfigured()) return [];
  const res = await fetch(`${baseUrl()}/api/v1/recall`, {
    method: "POST",
    headers: headers(true),
    body: JSON.stringify({
      query,
      search_type: "CHUNKS",
      datasets: [opts?.datasetName || cogneeDataset()],
    }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Cognee recall ${res.status}: ${t.slice(0, 300)}`);
  }
  const data = (await res.json()) as CogneeChunkHit[] | { results?: CogneeChunkHit[] };
  const hits = Array.isArray(data) ? data : data.results || [];
  return hits.slice(0, opts?.limit ?? 5);
}
