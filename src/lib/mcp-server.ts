import { createHmac, randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { db } from "@/lib/db";
import { signedObjectUrl } from "@/lib/storage";

// Servidor MCP do app. Roda dentro do Next.js (rota /api/mcp), em modo stateless:
// cada requisição é autenticada pelo token Bearer e recebe um servidor novo.

const statusError = (status: number, msg: string) => { const e: any = Error(msg); e.status = status; return e; };
const digest = (s: string) => {
  const secret = process.env.MCP_TOKEN_SECRET;
  if (!secret || secret.length < 32) throw Error("MCP_TOKEN_SECRET precisa ter ao menos 32 caracteres");
  return createHmac("sha256", secret).update(s).digest("hex");
};

// Valida o token. Só chamadas de ferramenta (tools/call) consomem usage_limit.
export async function authorizeMcp(req: Request, tool?: string) {
  const h = req.headers.get("authorization") ?? "";
  if (!h.startsWith("Bearer ")) throw statusError(401, "Bearer token obrigatório");
  const pool = db();
  const q = await pool.query("SELECT id,owner_id,permissions,expires_at,revoked_at,usage_limit,usage_count FROM mcp_tokens WHERE token_hash=$1", [digest(h.slice(7))]);
  if (!q.rowCount) throw statusError(401, "Token inválido");
  const row = q.rows[0];
  if (!row.owner_id) throw statusError(401, "Token sem proprietário; revogue e crie um novo token");
  if (row.revoked_at || (row.expires_at && new Date(row.expires_at) < new Date())) throw statusError(401, "Token expirado ou revogado");
  const scopes = Array.isArray(row.permissions) ? row.permissions : [];
  if (tool && !scopes.includes("*") && !scopes.includes(tool)) throw statusError(403, "Token sem permissão para " + tool);
  if (!tool) {
    await pool.query("UPDATE mcp_tokens SET last_used_at=now() WHERE id=$1", [row.id]);
    return { ownerId: String(row.owner_id), tokenId: String(row.id) };
  }
  const used = await pool.query("UPDATE mcp_tokens SET last_used_at=now(),usage_count=usage_count+1 WHERE id=$1 AND (usage_limit IS NULL OR usage_count<usage_limit) RETURNING id", [row.id]);
  if (!used.rowCount) throw statusError(403, "Limite de utilização do token atingido");
  return { ownerId: String(row.owner_id), tokenId: String(row.id) };
}

export function buildMcpServer(ownerId:string){const pool=db();const s=new McpServer({name:"youtube-ai-video-gpt",version:"0.2.0"});
s.tool("create_episode","Cria uma produção privada da conta dona do token e retorna o ID do job.",{theme:z.string().min(12).max(4000),duration_minutes:z.number().int().min(1).max(30).default(20),target_age:z.string().default("4–8 anos"),language:z.literal("pt-BR").default("pt-BR"),visual_style:z.string().default("Cartoon 2D original")},async a=>{const id=randomUUID(),request={...a};const q=await pool.query("INSERT INTO productions(id,owner_id,theme,request,status,progress) VALUES($1,$2,$3,$4,'queued',0) RETURNING id,status,created_at",[id,ownerId,a.theme,JSON.stringify(request)]);return{content:[{type:"text",text:JSON.stringify(q.rows[0])}]};});
s.tool("get_job_status","Consulta somente produções pertencentes à conta dona do token.",{job_id:z.string().uuid()},async a=>{const q=await pool.query("SELECT id,theme,status,progress,current_stage,current_stage_key,error,quality_report,created_at,updated_at FROM productions WHERE id=$1 AND owner_id=$2",[a.job_id,ownerId]);return{content:[{type:"text",text:q.rowCount?JSON.stringify(q.rows[0]):"Produção não encontrada"}],isError:!q.rowCount};});
s.tool("get_episode_result","Retorna links assinados apenas para MP4 da própria conta.",{job_id:z.string().uuid()},async a=>{const q=await pool.query("SELECT id,status,result FROM productions WHERE id=$1 AND owner_id=$2",[a.job_id,ownerId]);if(!q.rowCount)return{content:[{type:"text",text:"Produção não encontrada"}],isError:true};const r=q.rows[0];const asset=await pool.query("SELECT storage_key,size_bytes,metadata FROM assets WHERE production_id=$1 AND kind='final_video' AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1",[a.job_id]);if(r.status!=="completed"||!asset.rowCount)return{content:[{type:"text",text:JSON.stringify({id:r.id,status:r.status,final_video_available:false})}]};const key=asset.rows[0].storage_key;const preview_url=await signedObjectUrl(key,false);const download_url=await signedObjectUrl(key,true);return{content:[{type:"text",text:JSON.stringify({id:r.id,status:r.status,final_video_available:true,preview_url,download_url,bytes:asset.rows[0].size_bytes,metadata:asset.rows[0].metadata})}]};});
s.tool("list_characters","Lista somente personagens privados da conta dona do token.",{},async()=>{const q=await pool.query("SELECT id,name,description,personality,visual_identity,version FROM characters WHERE owner_id=$1 ORDER BY name LIMIT 100",[ownerId]);return{content:[{type:"text",text:JSON.stringify(q.rows)}]};});
s.tool("get_character","Obtém a ficha de um personagem da própria conta.",{character_id:z.string().uuid()},async a=>{const q=await pool.query("SELECT id,name,description,personality,visual_identity,voice_profile,rig,version,provenance FROM characters WHERE id=$1 AND owner_id=$2",[a.character_id,ownerId]);return{content:[{type:"text",text:q.rowCount?JSON.stringify(q.rows[0]):"Personagem não encontrado"}],isError:!q.rowCount};});
s.tool("list_skills","Lista skills globais habilitadas para os agentes.",{},async()=>{const q=await pool.query("SELECT id,name,description,category,version FROM skills WHERE enabled=true ORDER BY category,name");return{content:[{type:"text",text:JSON.stringify(q.rows)}]};});
s.tool("cancel_job","Cancela somente uma produção da conta dona do token.",{job_id:z.string().uuid()},async a=>{const c=await pool.connect();try{await c.query("BEGIN");const q=await c.query("UPDATE productions SET status='cancelled',cancelled_at=now(),lease_owner=NULL,lease_until=NULL,updated_at=now() WHERE id=$1 AND owner_id=$2 AND status IN('queued','planning','quality_review','researching','scripting','designing','animating','dubbing','lip_sync','editing','rendering') RETURNING id,status",[a.job_id,ownerId]);if(!q.rowCount){await c.query("ROLLBACK");return{content:[{type:"text",text:"Produção não encontrada ou não cancelável"}],isError:true}}await c.query("UPDATE render_tasks SET status='cancelled',lease_owner=NULL,lease_until=NULL,updated_at=now() WHERE production_id=$1 AND status IN('queued','running')",[a.job_id]);await c.query("COMMIT");return{content:[{type:"text",text:JSON.stringify(q.rows[0])}]};}catch(e){await c.query("ROLLBACK");throw e}finally{c.release()}});
return s;}
