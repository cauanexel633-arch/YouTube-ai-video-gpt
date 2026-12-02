import { neon } from "@neondatabase/serverless";
import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const runtime = "nodejs";

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: NextRequest) {
  const expected = process.env.MCP_ADMIN_SECRET ?? "";
  const supplied = request.headers.get("x-admin-secret") ?? "";
  if (!expected || !safeEqual(expected, supplied)) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const parsed = z.object({ tokenId: z.string().uuid() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "tokenId inválido." }, { status: 422 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Banco não configurado." }, { status: 503 });
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`UPDATE mcp_tokens SET revoked_at = NOW() WHERE id = ${parsed.data.tokenId}::uuid AND revoked_at IS NULL RETURNING id`;
  return NextResponse.json({ revoked: rows.length === 1 });
}
