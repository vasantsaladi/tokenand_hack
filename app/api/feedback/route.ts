import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    const items = await db
      .collection(COLLECTIONS.feedback)
      .find({})
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray();
    return NextResponse.json({
      feedback: items.map((f) => ({
        ...f,
        _id: f._id.toHexString(),
        embedding: undefined,
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
