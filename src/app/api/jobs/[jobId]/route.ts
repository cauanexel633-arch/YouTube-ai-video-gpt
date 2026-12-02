import { neon } from "@neondatabase/serverless";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, context: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) return NextResponse.json({ error: "ID inválido." }, { status: 400 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Banco não configurado." }, { status: 503 });

  try {
    const sql = neon(process.env.DATABASE_URL);
    const rows = await sql`
      SELECT id, status, progress, stage, preview_url, download_url, error_message, created_at, updated_at
      FROM production_jobs WHERE id = ${jobId}::uuid LIMIT 1
    `;
    if (!rows.length) return NextResponse.json({ error: "Trabalho não encontrado." }, { status: 404 });
    return NextResponse.json(rows[0]);
  } catch {
    return NextResponse.json({ error: "Falha ao consultar trabalho." }, { status: 500 });
  }
}
