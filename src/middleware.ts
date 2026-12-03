import { NextRequest, NextResponse } from "next/server";

function decodeBase64Url(value: string) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(base64);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

async function validSession(token: string | undefined) {
  const secret = process.env.AUTH_SECRET;
  if (!token || !secret || secret.length < 32) return false;
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return false;
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      decodeBase64Url(signature),
      new TextEncoder().encode(encoded)
    );
    if (!valid) return false;
    const payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(encoded)));
    return Boolean(payload.sub && payload.sid && Number(payload.exp) > Date.now());
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  if (await validSession(request.cookies.get("yaiv_session")?.value)) return NextResponse.next();
  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Autenticação necessária" }, { status: 401 });
  }
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    "/",
    "/characters/:path*",
    "/editor/:path*",
    "/mcp/:path*",
    "/skills/:path*",
    "/api/jobs/:path*",
    "/api/characters/:path*",
    "/api/skills/:path*",
    "/api/providers/:path*",
    "/api/assets/:path*",\n    "/api/mcp/tokens/:path*",
    "/assets/:path*",
    "/settings/:path*"
  ]
};
