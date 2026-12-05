import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { recordDecision } from "@/lib/agent/investigate";
import type { Recommendation } from "@/lib/types";

export const dynamic = "force-dynamic";

const ALLOWED: Recommendation[] = [
  "DISMISS",
  "FURTHER_INVESTIGATION",
  "ESCALATE",
];

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const body = (await req.json()) as {
      decision?: Recommendation;
      note?: string;
      promoteLesson?: boolean;
      lesson?: string;
    };
    if (!body.decision || !ALLOWED.includes(body.decision)) {
      return NextResponse.json(
        {
          error:
            "decision must be DISMISS | FURTHER_INVESTIGATION | ESCALATE",
        },
        { status: 400 }
      );
    }
    const db = await getDb();
    const result = await recordDecision(db, id, body.decision, body.note || "", {
      promoteLesson: body.promoteLesson,
      lesson: body.lesson,
    });
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
