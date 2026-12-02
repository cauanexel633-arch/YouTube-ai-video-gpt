import { neon } from "@neondatabase/serverless";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const jobSchema = z.object({
  topic: z.string().trim().min(8).max(2000),
  targetDurationMinutes: z.number().int().min(1).max(30).default(8),
  targetAge: z.string().max(40).default("4–8 anos"),
  visualStyle: z.string().max(80).default("Cartoon 2D original")
});

export async function POST(request: NextRequest) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "DATABASE_URL não configurada. Crie o banco Neon e adicione a connection string no Vercel." }, { status: 503 });
  }

  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400 });
  }

  const parsed = jobSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos.", details: parsed.error.flatten() }, { status: 422 });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);
    const id = crypto.randomUUID();
    const input = parsed.data;
    await sql`
      INSERT INTO production_jobs
        (id, topic, target_duration_minutes, target_age, visual_style, status, source)
      VALUES
        (${id}::uuid, ${input.topic}, ${input.targetDurationMinutes}, ${input.targetAge}, ${input.visualStyle}, 'queued', 'dashboard')
    `;
    return NextResponse.json({ jobId: id, status: "queued", statusUrl: `/api/jobs/${id}` }, { status: 202 });
  } catch (error) {
    console.error("job_create_failed", error);
    return NextResponse.json({ error: "Falha ao registrar o trabalho no banco de dados." }, { status: 500 });
  }
}
