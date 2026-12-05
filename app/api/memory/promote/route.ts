import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { promoteLesson } from "@/lib/memory/institutional";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      sourceInvestigationId?: string;
      sourceAlertId?: string;
      lesson?: string;
      typology?: string;
    };
    if (!body.sourceInvestigationId || !body.sourceAlertId || !body.lesson) {
      return NextResponse.json(
        { error: "sourceInvestigationId, sourceAlertId, and lesson required" },
        { status: 400 }
      );
    }
    const db = await getDb();
    const memory = await promoteLesson(db, {
      sourceInvestigationId: body.sourceInvestigationId,
      sourceAlertId: body.sourceAlertId,
      lesson: body.lesson,
      typology: body.typology,
    });
    return NextResponse.json({ memory });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
