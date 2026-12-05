import { readFileSync, existsSync, statSync } from "fs";
import path from "path";
import type { Db } from "mongodb";
import { COLLECTIONS } from "@/lib/types";
import type { Entity, SupportingDocument } from "@/lib/types";
import { contentHash } from "@/lib/evidence/verify";

const ROOT = process.cwd();

export async function getCustomerProfile(db: Db, nameOrId: string) {
  const byId = await db.collection<Entity>(COLLECTIONS.entities).findOne({
    _id: nameOrId,
  });
  if (byId) {
    return {
      found: true,
      profile: {
        customerId: byId._id,
        customerType: byId.type,
        name: byId.name,
        country: byId.country,
        dateOfBirth: byId.dateOfBirth,
        incorporationDate: byId.incorporationDate,
        riskTags: byId.riskTags,
        occupationOrIndustry:
          byId.type === "company" ? "synthetic_business" : "synthetic_individual",
        verificationStatus: "synthetic_verified",
      },
    };
  }
  const all = await db.collection<Entity>(COLLECTIONS.entities).find({}).toArray();
  const hit = all.find(
    (e) =>
      e.name.toLowerCase() === nameOrId.toLowerCase() ||
      e.aliases?.some((a) => a.toLowerCase() === nameOrId.toLowerCase())
  );
  if (!hit) return { found: false, nameOrId };
  return getCustomerProfile(db, hit._id);
}

export async function listDocumentsForEntities(
  db: Db,
  entityIds: string[]
): Promise<SupportingDocument[]> {
  if (!entityIds.length) return [];
  return db
    .collection<SupportingDocument>(COLLECTIONS.documents)
    .find({ relatedEntityIds: { $in: entityIds } })
    .toArray();
}

export async function retrieveEvidenceDocument(
  db: Db,
  documentId: string
): Promise<{
  found: boolean;
  available?: boolean;
  missingReason?: string;
  document?: SupportingDocument;
  fileContents?: string;
  contentHash?: string;
}> {
  const doc = await db
    .collection<SupportingDocument>(COLLECTIONS.documents)
    .findOne({ documentId });
  if (!doc) return { found: false };

  if (!doc.available) {
    return {
      found: true,
      available: false,
      missingReason: doc.missingReason || "Document not on file",
      document: doc,
    };
  }

  // Registry-only extracts (no file) — use excerpt + stored hash
  if (!doc.filePath) {
    const body = doc.excerpt || doc.title || doc.documentId;
    const hash = doc.contentHash || contentHash(body);
    return {
      found: true,
      available: true,
      document: { ...doc, contentHash: hash },
      fileContents: body,
      contentHash: hash,
    };
  }

  const abs = path.isAbsolute(doc.filePath)
    ? doc.filePath
    : path.join(ROOT, doc.filePath);
  if (!existsSync(abs) || !statSync(abs).isFile()) {
    return {
      found: true,
      available: false,
      missingReason: `File missing on disk: ${doc.filePath}`,
      document: doc,
    };
  }
  const fileContents = readFileSync(abs, "utf8");
  const hash = contentHash(fileContents);
  return {
    found: true,
    available: true,
    document: { ...doc, contentHash: hash },
    fileContents,
    contentHash: hash,
  };
}

export async function verifyEvidenceRecord(
  db: Db,
  evidenceId: string,
  caseEvidence: { id: string; sourceId?: string; sourceCollection: string }[]
) {
  const rec = caseEvidence.find((e) => e.id === evidenceId);
  if (!rec) {
    return {
      ok: false,
      reason: "unknown_evidence_id",
      evidenceId,
    };
  }
  if (rec.sourceCollection === "transactions" && rec.sourceId) {
    const tx = await db.collection(COLLECTIONS.transactions).findOne({
      txId: rec.sourceId,
    });
    if (!tx) {
      return { ok: false, reason: "source_inaccessible", evidenceId };
    }
    return {
      ok: true,
      evidenceId,
      verifiedValue: { amount: tx.amount, txId: tx.txId },
    };
  }
  if (rec.sourceCollection === "documents" && rec.sourceId) {
    const doc = await retrieveEvidenceDocument(db, rec.sourceId);
    if (!doc.found || !doc.available) {
      return {
        ok: false,
        reason: "document_missing",
        evidenceId,
        missingReason: doc.missingReason,
      };
    }
    return {
      ok: true,
      evidenceId,
      contentHash: doc.contentHash,
      excerpt: doc.document?.excerpt,
    };
  }
  return { ok: true, evidenceId, note: "metadata_verified" };
}
