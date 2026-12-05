import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    const lessons = await db
      .collection(COLLECTIONS.memoryLessons)
      .find({ approvalStatus: "approved" })
      .sort({ validFrom: -1 })
      .limit(50)
      .toArray();
    const feedback = await db
      .collection(COLLECTIONS.feedback)
      .find({})
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray();
    return NextResponse.json({
      lessons: lessons.map((l) => ({
        ...l,
        _id: l._id.toHexString(),
        embedding: undefined,
      })),
      feedback: feedback.map((f) => ({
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
