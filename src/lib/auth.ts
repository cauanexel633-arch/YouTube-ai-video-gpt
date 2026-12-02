import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { db } from "./db";

const COOKIE = "yaiv_session";
type Payload = { sub: string; sid: string; exp: number };
export type AuthUser = { id: string; email: string; display_name: string | null; role: string };

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw Error("AUTH_SECRET precisa ter pelo menos 32 caracteres");
  return value;
}
function sign(value: string) { return createHmac("sha256", secret()).update(value).digest("base64url"); }
function tokenHash(value: string) { return createHash("sha256").update(value).digest("hex"); }
function parseCookie(req: Request) {
  const raw = req.headers.get("cookie") ?? "";
  const value = raw.split(";").map(x => x.trim()).find(x => x.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
  if (!value) return null;
  const [encoded, signature] = value.split(".");
  if (!encoded || !signature) return null;
  const expected = sign(encoded);
  const a = Buffer.from(signature), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a,b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded,"base64url").toString("utf8")) as Payload;
    if (!payload.sub || !payload.sid || payload.exp < Date.now()) return null;
    return { payload, token: value };
  } catch { return null; }
}
export async function requireUser(req: Request): Promise<AuthUser | null> {
  const parsed = parseCookie(req);
  if (!parsed) return null;
  const q = await db().query(
    "SELECT u.id,u.email,u.display_name,u.role FROM user_sessions s JOIN users u ON u.id=s.user_id WHERE s.id=$1 AND s.user_id=$2 AND s.token_hash=$3 AND s.revoked_at IS NULL AND s.expires_at>now()",
    [parsed.payload.sid, parsed.payload.sub, tokenHash(parsed.token)]
  );
  return q.rowCount ? q.rows[0] as AuthUser : null;
}
export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(password,salt,64).toString("hex");
}
export function verifyPassword(password: string, stored: string) {
  const [salt,hash] = stored.split(":");
  if (!salt || !hash) return false;
  const actual = scryptSync(password,salt,64);
  const expected = Buffer.from(hash,"hex");
  return actual.length === expected.length && timingSafeEqual(actual,expected);
}
export async function issueSession(userId: string) {
  const sid = randomUUID();
  const exp = Date.now() + 7*24*60*60*1000;
  const encoded = Buffer.from(JSON.stringify({sub:userId,sid,exp} satisfies Payload)).toString("base64url");
  const token = encoded + "." + sign(encoded);
  await db().query("INSERT INTO user_sessions(id,user_id,token_hash,expires_at) VALUES($1,$2,$3,to_timestamp($4/1000.0))",[sid,userId,tokenHash(token),exp]);
  return token;
}
export async function revokeSession(req: Request) {
  const parsed = parseCookie(req);
  if (parsed) await db().query("UPDATE user_sessions SET revoked_at=now() WHERE id=$1 AND user_id=$2",[parsed.payload.sid,parsed.payload.sub]);
}
export function sessionCookie(token: string, maxAge = 604800) {
  return COOKIE + "=" + token + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + maxAge + (process.env.NODE_ENV === "production" ? "; Secure" : "");
}
export function clearSessionCookie() {
  return COOKIE + "=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" + (process.env.NODE_ENV === "production" ? "; Secure" : "");
}

export async function requireAdmin(req:Request):Promise<AuthUser|null>{const user=await requireUser(req);return user?.role==="admin"?user:null}
