import { NextResponse } from "next/server";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { authorizeMcp, buildMcpServer } from "@/lib/mcp-server";

// Endpoint MCP (Streamable HTTP) em /api/mcp. Autenticação própria por token Bearer,
// por isso não passa pela sessão do dashboard (o middleware não protege este caminho).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

async function handle(req: Request) {
  try {
    const body = req.method === "POST" ? await req.clone().json().catch(() => undefined) : undefined;
    const tool = body?.method === "tools/call" ? String(body?.params?.name ?? "") : undefined;
    const auth = await authorizeMcp(req, tool);
    const server = buildMcpServer(auth.ownerId);
    // Modo stateless: sem sessão guardada na memória, para funcionar em serverless.
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    await server.connect(transport);
    return await transport.handleRequest(req, { parsedBody: body });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Unauthorized" }, { status: e?.status ?? 401 });
  }
}

export const POST = handle;
export const GET = handle;
export const DELETE = handle;
