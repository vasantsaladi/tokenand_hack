import { ObjectId, type Db } from "mongodb";
import { cosineSimilarity, textEmbedding } from "@/lib/llm";
import { COLLECTIONS } from "@/lib/types";
import type {
  Account,
  Entity,
  Feedback,
  NewsItem,
  Sanction,
  Transaction,
} from "@/lib/types";
import { nameSimilarity, normalizeName } from "./similarity";

function summarize(obj: unknown, max = 600): string {
  const s = JSON.stringify(obj);
  return s.length > max ? s.slice(0, max) + "…" : s;
}

export async function getTransaction(db: Db, txId: string) {
  const tx = await db.collection<Transaction>(COLLECTIONS.transactions).findOne({ txId });
  if (!tx) return { found: false, txId };
  const from = await db.collection<Account>(COLLECTIONS.accounts).findOne({ accountId: tx.fromAccount });
  const to = await db.collection<Account>(COLLECTIONS.accounts).findOne({ accountId: tx.toAccount });
  let fromEntity: Entity | null = null;
  let toEntity: Entity | null = null;
  if (from) {
    fromEntity = await db.collection<Entity>(COLLECTIONS.entities).findOne({ _id: from.holderEntityId });
  }
  if (to) {
    toEntity = await db.collection<Entity>(COLLECTIONS.entities).findOne({ _id: to.holderEntityId });
  }
  return {
    found: true,
    transaction: tx,
    fromAccount: from,
    toAccount: to,
    fromEntity,
    toEntity,
  };
}

export async function getAccountHistory(db: Db, accountId: string, days = 400) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  // Keep a wide floor so synthetic seed history is always visible in demos
  const seedSince = new Date(Date.now() - 500 * 24 * 60 * 60 * 1000);
  const cutoff = since < seedSince ? since : seedSince;

  const pipeline = [
    {
      $match: {
        $or: [{ fromAccount: accountId }, { toAccount: accountId }],
        timestamp: { $gte: cutoff },
      },
    },
    {
      $facet: {
        stats: [
          {
            $group: {
              _id: null,
              count: { $sum: 1 },
              avg: { $avg: "$amount" },
              max: { $max: "$amount" },
              min: { $min: "$amount" },
              totalIn: {
                $sum: {
                  $cond: [{ $eq: ["$toAccount", accountId] }, "$amount", 0],
                },
              },
              totalOut: {
                $sum: {
                  $cond: [{ $eq: ["$fromAccount", accountId] }, "$amount", 0],
                },
              },
            },
          },
        ],
        counterparties: [
          {
            $project: {
              counterparty: {
                $cond: [
                  { $eq: ["$fromAccount", accountId] },
                  "$toAccount",
                  "$fromAccount",
                ],
              },
              amount: 1,
              memo: 1,
              timestamp: 1,
              channel: 1,
              direction: {
                $cond: [{ $eq: ["$fromAccount", accountId] }, "out", "in"],
              },
            },
          },
          {
            $group: {
              _id: "$counterparty",
              count: { $sum: 1 },
              total: { $sum: "$amount" },
              memos: { $addToSet: "$memo" },
              channels: { $addToSet: "$channel" },
            },
          },
          { $sort: { count: -1 } },
          { $limit: 10 },
        ],
        outliers: [
          { $sort: { amount: -1 } },
          { $limit: 5 },
          {
            $project: {
              txId: 1,
              amount: 1,
              fromAccount: 1,
              toAccount: 1,
              memo: 1,
              timestamp: 1,
              channel: 1,
            },
          },
        ],
        recurring: [
          {
            $group: {
              _id: {
                counterparty: {
                  $cond: [
                    { $eq: ["$fromAccount", accountId] },
                    "$toAccount",
                    "$fromAccount",
                  ],
                },
                amount: "$amount",
                memo: "$memo",
              },
              count: { $sum: 1 },
            },
          },
          { $match: { count: { $gte: 3 } } },
          { $sort: { count: -1 } },
          { $limit: 10 },
        ],
      },
    },
  ];

  const [result] = await db
    .collection(COLLECTIONS.transactions)
    .aggregate(pipeline)
    .toArray();

  return {
    accountId,
    days,
    stats: result?.stats?.[0] || { count: 0 },
    recurringCounterparties: result?.counterparties || [],
    recurringPatterns: result?.recurring || [],
    outliers: result?.outliers || [],
  };
}

export async function getEntity(db: Db, nameOrId: string) {
  const byId = await db.collection<Entity>(COLLECTIONS.entities).findOne({
    _id: nameOrId,
  });
  if (byId) return { found: true, entity: byId };

  const norm = normalizeName(nameOrId);
  const all = await db.collection<Entity>(COLLECTIONS.entities).find({}).toArray();
  const scored = all
    .map((e) => {
      const names = [e.name, ...(e.aliases || [])];
      const score = Math.max(...names.map((n) => nameSimilarity(n, nameOrId)));
      return { entity: e, score };
    })
    .filter((x) => x.score >= 0.55 || normalizeName(x.entity.name).includes(norm))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  if (scored.length === 0) return { found: false, nameOrId };
  return { found: true, entity: scored[0].entity, candidates: scored };
}

export async function getOwnershipChain(db: Db, entityId: string, depth = 3) {
  const upward = await db
    .collection(COLLECTIONS.ownership)
    .aggregate([
      { $match: { ownedId: entityId } },
      {
        $graphLookup: {
          from: COLLECTIONS.ownership,
          startWith: "$ownerId",
          connectFromField: "ownerId",
          connectToField: "ownedId",
          as: "chainUp",
          maxDepth: depth - 1,
        },
      },
    ])
    .toArray();

  const downward = await db
    .collection(COLLECTIONS.ownership)
    .aggregate([
      { $match: { ownerId: entityId } },
      {
        $graphLookup: {
          from: COLLECTIONS.ownership,
          startWith: "$ownedId",
          connectFromField: "ownedId",
          connectToField: "ownerId",
          as: "chainDown",
          maxDepth: depth - 1,
        },
      },
    ])
    .toArray();

  const edgeKey = (o: { ownerId: string; ownedId: string; role: string }) =>
    `${o.ownerId}|${o.ownedId}|${o.role}`;
  const edgesMap = new Map<string, { ownerId: string; ownedId: string; percent: number; role: string; source: string }>();

  for (const row of upward) {
    edgesMap.set(edgeKey(row as never), row as never);
    for (const c of (row.chainUp || []) as typeof row[]) {
      edgesMap.set(edgeKey(c as never), c as never);
    }
  }
  for (const row of downward) {
    edgesMap.set(edgeKey(row as never), row as never);
    for (const c of (row.chainDown || []) as typeof row[]) {
      edgesMap.set(edgeKey(c as never), c as never);
    }
  }

  // Also pull direct edges either direction if graphLookup empty
  const direct = await db
    .collection(COLLECTIONS.ownership)
    .find({ $or: [{ ownerId: entityId }, { ownedId: entityId }] })
    .toArray();
  for (const d of direct) {
    edgesMap.set(edgeKey(d as never), d as never);
  }

  const edges = [...edgesMap.values()];
  const ids = new Set<string>([entityId]);
  for (const e of edges) {
    ids.add(e.ownerId);
    ids.add(e.ownedId);
  }

  const nodes = await db
    .collection<Entity>(COLLECTIONS.entities)
    .find({ _id: { $in: [...ids] } })
    .toArray();

  const ubos = edges
    .filter((e) => e.role === "ubo")
    .map((e) => nodes.find((n) => n._id === e.ownerId))
    .filter(Boolean);

  return {
    entityId,
    depth,
    nodes,
    edges,
    ubos,
  };
}

export async function traceFunds(
  db: Db,
  txId: string,
  hops = 3,
  windowHours = 72
) {
  const seed = await db.collection<Transaction>(COLLECTIONS.transactions).findOne({ txId });
  if (!seed) return { found: false, txId };

  const collected: Transaction[] = [seed];
  const seen = new Set<string>([seed.txId]);

  // Forward: money leaving the destination account after seed
  let frontierOut = [seed.toAccount];
  let frontierIn = [seed.fromAccount];
  const seedTime = new Date(seed.timestamp).getTime();
  const windowMs = windowHours * 3600 * 1000;

  for (let h = 0; h < hops; h++) {
    const nextOut: string[] = [];
    for (const acct of frontierOut) {
      const forwards = await db
        .collection<Transaction>(COLLECTIONS.transactions)
        .find({
          fromAccount: acct,
          timestamp: {
            $gte: new Date(seedTime - windowMs),
            $lte: new Date(seedTime + windowMs),
          },
        })
        .sort({ timestamp: 1 })
        .limit(20)
        .toArray();
      for (const t of forwards) {
        if (seen.has(t.txId)) continue;
        // Prefer transfers after or near the seed
        if (new Date(t.timestamp).getTime() < seedTime - 3600 * 1000) continue;
        seen.add(t.txId);
        collected.push(t);
        nextOut.push(t.toAccount);
      }
    }
    frontierOut = [...new Set(nextOut)];

    const nextIn: string[] = [];
    for (const acct of frontierIn) {
      const backs = await db
        .collection<Transaction>(COLLECTIONS.transactions)
        .find({
          toAccount: acct,
          timestamp: {
            $gte: new Date(seedTime - windowMs),
            $lte: new Date(seedTime + windowMs),
          },
        })
        .sort({ timestamp: -1 })
        .limit(20)
        .toArray();
      for (const t of backs) {
        if (seen.has(t.txId)) continue;
        if (new Date(t.timestamp).getTime() > seedTime + 3600 * 1000) continue;
        seen.add(t.txId);
        collected.push(t);
        nextIn.push(t.fromAccount);
      }
    }
    frontierIn = [...new Set(nextIn)];
  }

  collected.sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const accountIds = [
    ...new Set(collected.flatMap((t) => [t.fromAccount, t.toAccount])),
  ];
  const accts = await db
    .collection<Account>(COLLECTIONS.accounts)
    .find({ accountId: { $in: accountIds } })
    .toArray();
  const entityIds = accts.map((a) => a.holderEntityId);
  const ents = await db
    .collection<Entity>(COLLECTIONS.entities)
    .find({ _id: { $in: entityIds } })
    .toArray();

  return {
    found: true,
    seedTxId: txId,
    hops,
    windowHours,
    path: collected.map((t) => ({
      txId: t.txId,
      fromAccount: t.fromAccount,
      toAccount: t.toAccount,
      amount: t.amount,
      timestamp: t.timestamp,
      memo: t.memo,
      channel: t.channel,
      fromEntity: ents.find(
        (e) => e._id === accts.find((a) => a.accountId === t.fromAccount)?.holderEntityId
      )?.name,
      toEntity: ents.find(
        (e) => e._id === accts.find((a) => a.accountId === t.toAccount)?.holderEntityId
      )?.name,
    })),
  };
}

export async function screenSanctions(
  db: Db,
  name: string,
  dob?: string,
  country?: string
) {
  const list = await db.collection<Sanction>(COLLECTIONS.sanctions).find({}).toArray();
  const candidates = list
    .map((s) => {
      const names = [s.name, ...(s.aliases || [])];
      let best = 0;
      let matchedAs = s.name;
      for (const n of names) {
        const score = nameSimilarity(n, name);
        if (score > best) {
          best = score;
          matchedAs = n;
        }
      }
      const reasons: string[] = [];
      if (best >= 0.5) reasons.push(`name_similarity=${best.toFixed(2)} vs "${matchedAs}"`);
      let disproven = false;
      if (country && s.country && country.toUpperCase() !== s.country.toUpperCase()) {
        reasons.push(`country_mismatch query=${country} listed=${s.country}`);
        // Clear demographic mismatch disproves the hit even on a strong name match
        disproven = true;
      }
      if (dob) {
        reasons.push(
          `dob_provided=${dob} (list entry has no DOB; use with country to confirm/refute)`
        );
      }
      return {
        sanction: s,
        similarity: best,
        matchedAs,
        reasons,
        disprovenByDemographics: disproven,
      };
    })
    .filter((c) => c.similarity >= 0.55)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 8);

  return { query: { name, dob, country }, candidates };
}

export async function searchAdverseMedia(db: Db, name: string) {
  const key = process.env.YOU_API_KEY;
  if (key) {
    try {
      const res = await fetch("https://ydc-index.io/v1/search", {
        method: "POST",
        headers: {
          "X-API-Key": key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: `${name} bribery OR corruption OR sanctions OR fraud OR investigation`,
          count: 5,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          results?: { web?: { title?: string; url?: string; description?: string; snippets?: string[] }[] };
        };
        const web = data.results?.web || [];
        return {
          source: "you.com",
          items: web.map((w) => ({
            entityName: name,
            headline: w.title || "",
            snippet: w.description || w.snippets?.[0] || "",
            url: w.url || "",
            sentiment: /bribery|corruption|sanction|fraud|indict|probe|investigat/i.test(
              `${w.title} ${w.description}`
            )
              ? "adverse"
              : "neutral",
          })),
        };
      }
    } catch (err) {
      console.warn("You.com search failed, falling back to seed news", err);
    }
  }

  const all = await db.collection<NewsItem>(COLLECTIONS.news).find({}).toArray();
  const scored = all
    .map((n) => ({
      item: n,
      score: Math.max(
        nameSimilarity(n.entityName, name),
        normalizeName(n.headline).includes(normalizeName(name)) ? 0.8 : 0
      ),
    }))
    .filter((x) => x.score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  return {
    source: "news_collection",
    items: scored.map((s) => s.item),
  };
}

export async function recallSimilarCases(db: Db, summary: string) {
  const embedding = textEmbedding(summary);
  const all = await db.collection<Feedback>(COLLECTIONS.feedback).find({}).toArray();

  if (all.length === 0) {
    return { source: "none", cases: [] as Feedback[] };
  }

  // Prefer in-app cosine over Vector Search for hackathon reliability
  const ranked = all
    .map((f) => {
      const emb = f.embedding?.length ? f.embedding : textEmbedding(f.featuresSummary || f.typology);
      return {
        feedback: f,
        score: cosineSimilarity(embedding, emb),
        typologyBoost: summary.toLowerCase().includes((f.typology || "").toLowerCase())
          ? 0.1
          : 0,
      };
    })
    .map((x) => ({ ...x, score: x.score + x.typologyBoost }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return {
    source: "cosine_fallback",
    cases: ranked.map((r) => ({
      ...r.feedback,
      similarity: r.score,
    })),
  };
}

export const TOOL_NAMES = [
  "getTransaction",
  "getAccountHistory",
  "getEntity",
  "getOwnershipChain",
  "traceFunds",
  "screenSanctions",
  "searchAdverseMedia",
  "recallSimilarCases",
  "getCustomerProfile",
  "retrieveEvidence",
  "listDocuments",
  "verifyEvidence",
] as const;

export type ToolName = (typeof TOOL_NAMES)[number];

export async function runTool(
  db: Db,
  tool: ToolName,
  input: Record<string, unknown>
): Promise<{ result: unknown; outputSummary: string }> {
  const {
    getCustomerProfile,
    listDocumentsForEntities,
    retrieveEvidenceDocument,
    verifyEvidenceRecord,
  } = await import("./documents");

  let result: unknown;
  switch (tool) {
    case "getTransaction":
      result = await getTransaction(db, String(input.txId));
      break;
    case "getAccountHistory":
      result = await getAccountHistory(
        db,
        String(input.accountId),
        Number(input.days ?? 365)
      );
      break;
    case "getEntity":
      result = await getEntity(db, String(input.nameOrId));
      break;
    case "getOwnershipChain":
      result = await getOwnershipChain(
        db,
        String(input.entityId),
        Number(input.depth ?? 3)
      );
      break;
    case "traceFunds":
      result = await traceFunds(
        db,
        String(input.txId),
        Number(input.hops ?? 3),
        Number(input.windowHours ?? 72)
      );
      break;
    case "screenSanctions":
      result = await screenSanctions(
        db,
        String(input.name),
        input.dob ? String(input.dob) : undefined,
        input.country ? String(input.country) : undefined
      );
      break;
    case "searchAdverseMedia":
      result = await searchAdverseMedia(db, String(input.name));
      break;
    case "recallSimilarCases":
      result = await recallSimilarCases(db, String(input.summary));
      break;
    case "getCustomerProfile":
      result = await getCustomerProfile(db, String(input.nameOrId));
      break;
    case "retrieveEvidence":
      result = await retrieveEvidenceDocument(db, String(input.documentId));
      break;
    case "listDocuments":
      result = await listDocumentsForEntities(
        db,
        Array.isArray(input.entityIds)
          ? (input.entityIds as string[])
          : String(input.entityIds || "")
              .split(",")
              .filter(Boolean)
      );
      break;
    case "verifyEvidence":
      result = await verifyEvidenceRecord(
        db,
        String(input.evidenceId),
        (input.caseEvidence as { id: string; sourceId?: string; sourceCollection: string }[]) ||
          []
      );
      break;
    default:
      result = { error: `Unknown tool ${tool}` };
  }
  return { result, outputSummary: summarize(result) };
}

export { ObjectId };
