import { createMcpHandler, McpServer } from "mcp-handler";
import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { authenticateMcpRequest, hasScope } from "@/lib/mcp-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handler = createMcpHandler(({ request }) => {
  const server = new McpServer({ name: "youtube-ai-video-gpt", version: "0.1.0" });

  server.registerTool(
    "create_episode",
    {
      description: "Envia um tema ao agente Diretor para iniciar a produção de um episódio infantil 2D. Retorna imediatamente o ID do trabalho.",
      inputSchema: z.object({
        topic: z.string().min(8).max(2000),
        target_duration_minutes: z.number().int().min(1).max(30).default(8),
        target_age: z.string().max(40).default("4–8 anos"),
        visual_style: z.string().max(80).default("Cartoon 2D original"),
        language: z.string().default("pt-BR")
      })
    },
    async (input) => {
      const auth = await authenticateMcpRequest(request);
      if (!auth || !hasScope(auth.scopes, "jobs:create")) throw new Error("Token inválido ou sem escopo jobs:create.");
      if (!process.env.DATABASE_URL) throw new Error("Banco Neon não configurado.");
      const sql = neon(process.env.DATABASE_URL);
      const id = crypto.randomUUID();
      await sql`
        INSERT INTO production_jobs (id, topic, target_duration_minutes, target_age, visual_style, source, status, result_json)
        VALUES (${id}::uuid, ${input.topic}, ${input.target_duration_minutes}, ${input.target_age}, ${input.visual_style}, 'mcp', 'queued',
          jsonb_build_object('language', ${input.language}))
      `;
      return { content: [{ type: "text", text: JSON.stringify({ job_id: id, status: "queued", status_url: `/api/jobs/${id}` }) }] };
    }
  );

  server.registerTool(
    "get_job_status",
    {
      description: "Consulta fase e progresso de um episódio criado pelo dashboard ou MCP.",
      inputSchema: z.object({ job_id: z.string().uuid() })
    },
    async ({ job_id }) => {
      const auth = await authenticateMcpRequest(request);
      if (!auth || !hasScope(auth.scopes, "jobs:read")) throw new Error("Token inválido ou sem escopo jobs:read.");
      const sql = neon(process.env.DATABASE_URL!);
      const rows = await sql`
        SELECT id, status, progress, stage, preview_url, download_url, error_message, created_at, updated_at
        FROM production_jobs WHERE id = ${job_id}::uuid LIMIT 1
      `;
      return { content: [{ type: "text", text: JSON.stringify(rows[0] ?? { error: "Trabalho não encontrado." }) }] };
    }
  );

  server.registerTool(
    "get_episode_result",
    {
      description: "Retorna os links de visualização e download quando o episódio estiver concluído.",
      inputSchema: z.object({ job_id: z.string().uuid() })
    },
    async ({ job_id }) => {
      const auth = await authenticateMcpRequest(request);
      if (!auth || !hasScope(auth.scopes, "jobs:read")) throw new Error("Token inválido ou sem escopo jobs:read.");
      const sql = neon(process.env.DATABASE_URL!);
      const rows = await sql`
        SELECT status, preview_url, download_url
        FROM production_jobs WHERE id = ${job_id}::uuid LIMIT 1
      `;
      if (!rows.length) return { content: [{ type: "text", text: "Trabalho não encontrado." }], isError: true };
      if (rows[0].status !== "completed" || !rows[0].preview_url || !rows[0].download_url) {
        return { content: [{ type: "text", text: JSON.stringify({ status: rows[0].status, message: "Os links estarão disponíveis quando a renderização e a auditoria terminarem." }) }] };
      }
      return { content: [{ type: "text", text: JSON.stringify({ preview_url: rows[0].preview_url, download_url: rows[0].download_url }) }] };
    }
  );

  return server;
}, { disableSse: true });

async function dispatch(request: Request) {
  const auth = await authenticateMcpRequest(request);
  if (!auth) return new Response(JSON.stringify({ error: "Bearer token MCP inválido ou expirado." }), { status: 401, headers: { "content-type": "application/json" } });
  return handler(request);
}

export async function POST(request: Request) { return dispatch(request); }
export async function GET(request: Request) { return dispatch(request); }
export async function DELETE(request: Request) { return dispatch(request); }
