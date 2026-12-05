import { Db, MongoClient } from "mongodb";
import clientPromise from "@/lib/mongodb";

const DB_NAME = process.env.MONGODB_DB || "sentinel";

export async function getDb(): Promise<Db> {
  if (!clientPromise) {
    throw new Error("MONGODB_URI is not set");
  }
  const client = await clientPromise;
  return client.db(DB_NAME);
}

/** Standalone client for CLI scripts (seed, indexes, try-tools). */
export async function getScriptDb(): Promise<{ db: Db; client: MongoClient }> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set");
  }
  const client = new MongoClient(uri, {
    appName: "sentinel-scripts",
    serverSelectionTimeoutMS: 12_000,
    connectTimeoutMS: 12_000,
  });
  await client.connect();
  return { db: client.db(DB_NAME), client };
}
