import { createHmac, timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";

export async function authenticateMcpRequest(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer (ytvg_[A-Za-z0-9_-]{32,})$/);
  if (!match || !process.env.MCP_TOKEN_SECRET || !process.env.DATABASE_URL) return null;

  const digest = createHmac("sha256", process.env.MCP_TOKEN_SECRET).update(match[1]).digest("hex");
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`
    SELECT id, scopes FROM mcp_tokens
    WHERE token_hash = ${digest}
      AND revoked_at IS NULL
      AND (expires_at IS NULL OR expires_at > NOW())
    LIMIT 1
  `;
  if (!rows.length) return null;

  await sql`UPDATE mcp_tokens SET last_used_at = NOW() WHERE id = ${rows[0].id}`;
  return { id: String(rows[0].id), scopes: rows[0].scopes as string[] };
}

export function hasScope(scopes: string[], scope: string) {
  return scopes.includes(scope) || scopes.includes("*");
}
