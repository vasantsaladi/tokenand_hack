/**
 * Create MongoDB indexes for Sentinel.
 * Run: npm run indexes
 *
 * Atlas Vector Search indexes (feedback.embedding, entities.embedding) must be
 * created in the Atlas UI / Atlas CLI — see README. This script creates
 * standard B-tree / text indexes that work everywhere.
 */
import "dotenv/config";
import { getScriptDb } from "../lib/db";
import { COLLECTIONS } from "../lib/types";

async function main() {
  const { db, client } = await getScriptDb();
  console.log(`Creating indexes on ${db.databaseName}…`);

  await db.collection(COLLECTIONS.transactions).createIndexes([
    { key: { txId: 1 }, unique: true, name: "txId_unique" },
    { key: { fromAccount: 1, timestamp: -1 }, name: "fromAccount_ts" },
    { key: { toAccount: 1, timestamp: -1 }, name: "toAccount_ts" },
  ]);

  await db.collection(COLLECTIONS.accounts).createIndexes([
    { key: { accountId: 1 }, unique: true, name: "accountId_unique" },
    { key: { holderEntityId: 1 }, name: "holderEntityId" },
  ]);

  await db.collection(COLLECTIONS.entities).createIndexes([
    { key: { name: 1 }, name: "name" },
    { key: { aliases: 1 }, name: "aliases" },
    { key: { name: "text", aliases: "text" }, name: "entities_text" },
  ]);

  await db.collection(COLLECTIONS.ownership).createIndexes([
    { key: { ownerId: 1 }, name: "ownerId" },
    { key: { ownedId: 1 }, name: "ownedId" },
    { key: { ownerId: 1, ownedId: 1, role: 1 }, name: "owner_owned_role" },
  ]);

  await db.collection(COLLECTIONS.sanctions).createIndexes([
    { key: { name: 1 }, name: "name" },
    { key: { aliases: 1 }, name: "aliases" },
    { key: { name: "text", aliases: "text" }, name: "sanctions_text" },
  ]);

  await db.collection(COLLECTIONS.news).createIndexes([
    { key: { entityName: 1 }, name: "entityName" },
    { key: { sentiment: 1 }, name: "sentiment" },
  ]);

  await db.collection(COLLECTIONS.alerts).createIndexes([
    { key: { alertId: 1 }, unique: true, name: "alertId_unique" },
    { key: { txId: 1 }, name: "txId" },
    { key: { status: 1, createdAt: -1 }, name: "status_created" },
  ]);

  await db.collection(COLLECTIONS.investigations).createIndexes([
    { key: { alertId: 1 }, name: "alertId" },
    { key: { status: 1 }, name: "status" },
  ]);

  await db.collection(COLLECTIONS.feedback).createIndexes([
    { key: { alertId: 1 }, name: "alertId" },
    { key: { typology: 1 }, name: "typology" },
  ]);

  await db.collection(COLLECTIONS.memoryLessons).createIndexes([
    { key: { memoryId: 1 }, unique: true, name: "memoryId_unique" },
    { key: { approvalStatus: 1, validFrom: -1 }, name: "approval_valid" },
    { key: { typology: 1 }, name: "typology" },
  ]);

  console.log("Indexes created.");
  console.log(`
Atlas Vector Search (optional — create in Atlas UI):
  Collection: feedback
  Index name: feedback_embedding_vector
  Path: embedding
  Dimensions: 64
  Similarity: cosine

  Collection: entities
  Index name: entities_embedding_vector
  Path: embedding
  Dimensions: 64
  Similarity: cosine

Without Vector Search, recallSimilarCases falls back to typology / cosine in-app.
`);

  await client.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
