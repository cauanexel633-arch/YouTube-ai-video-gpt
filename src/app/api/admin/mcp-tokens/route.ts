import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  scopes: z.array(z.enum(["jobs:create", "jobs:read", "characters:read", "skills:read"])).min(1).max(10).default(["jobs:create", "jobs:read"]),
  expiresInDays: z.number().int().min(1).max(365).optional()
});

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: NextRequest) {
  const expected = process.env.MCP_ADMIN_SECRET;
  const supplied = request.headers.get("x-admin-secret") ?? "";
  if (!expected || !safeEqual(expected, supplied)) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  if (!process.env.DATABASE_URL || !process.env.MCP_TOKEN_SECRET) return NextResponse.json({ error: "Banco ou segredo MCP não configurado." }, { status: 503 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos.", details: parsed.error.flatten() }, { status: 422 });

  const token = `ytvg_${randomBytes(32).toString("base64url")}`;
  const tokenHash = createHmac("sha256", process.env.MCP_TOKEN_SECRET).update(token).digest("hex");
  const sql = neon(process.env.DATABASE_URL);
  const expiry = parsed.data.expiresInDays ? new Date(Date.now() + parsed.data.expiresInDays * 86400000).toISOString() : null;
  const rows = await sql`
    INSERT INTO mcp_tokens (name, token_hash, scopes, expires_at)
    VALUES (${parsed.data.name}, ${tokenHash}, ${parsed.data.scopes}, ${expiry})
    RETURNING id, name, scopes, expires_at, created_at
  `;
  return NextResponse.json({ token, ...rows[0], warning: "Copie este token agora. Ele não será exibido novamente." }, { status: 201 });
}
