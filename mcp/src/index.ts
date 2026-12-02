import { randomUUID,createHash } from "node:crypto";
import { createServer } from "node:http";
import { Pool } from "pg";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_URL?.includes("localhost")?undefined:{rejectUnauthorized:false},max:4});
const host=process.env.MCP_HOST??"0.0.0.0";
const port=Number(process.env.MCP_PORT??3333);
const secret=process.env.MCP_TOKEN_SECRET;
if(!process.env.DATABASE_URL)throw new Error("DATABASE_URL ausente");
if(!secret||secret.length<32)throw new Error("MCP_TOKEN_SECRET precisa ter ao menos 32 caracteres");
const sessions=new Map<string,StreamableHTTPServerTransport>();
const digest=(s:string)=>createHash("sha256").update(s).digest("hex");

async function authorize(req:any,tool?:string){
  const header=String(req.headers.authorization??"");
  if(!header.startsWith("Bearer "))throw new Error("Bearer token obrigatório");
  const token=header.slice(7);
  const q=await pool.query("SELECT id,permissions,expires_at,revoked_at FROM mcp_tokens WHERE token_hash=$1",[digest(token)]);
  if(!q.rowCount)throw new Error("Token inválido");
  const row=q.rows[0];
  if(row.revoked_at||(row.expires_at&&new Date(row.expires_at)<new Date()))throw new Error("Token expirado ou revogado");
  const permissions=Array.isArray(row.permissions)?row.permissions:[];
  if(tool&&!permissions.includes("*")&&!permissions.includes(tool))throw new Error("Token sem permissão para "+tool);
  await pool.query("UPDATE mcp_tokens SET last_used_at=now() WHERE id=$1",[row.id]);
}

function buildServer(){
  const server=new McpServer({name:"youtube-ai-video-gpt",version:"0.1.0"});
  server.tool("create_episode","Cria uma produção e retorna imediatamente o identificador do job.",{
    theme:z.string().min(12).max(4000),
    duration_minutes:z.number().int().min(1).max(30).default(20),
    target_age:z.string().default("4–8 anos"),
    language:z.literal("pt-BR").default("pt-BR"),
    visual_style:z.string().default("Cartoon 2D original")
  },async(a)=>{
    const id=randomUUID();
    const request={theme:a.theme,duration_minutes:a.duration_minutes,target_age:a.target_age,language:a.language,visual_style:a.visual_style};
    const q=await pool.query("INSERT INTO productions(id,theme,request,status,progress) VALUES($1,$2,$3,'queued',0) RETURNING id,status,created_at",[id,a.theme,JSON.stringify(request)]);
    return {content:[{type:"text",text:JSON.stringify(q.rows[0])}]};
  });
  server.tool("get_job_status","Consulta estado, progresso, etapa e erros de uma produção.",{job_id:z.string().uuid()},async(a)=>{
    const q=await pool.query("SELECT id,theme,status,progress,current_stage,error,created_at,updated_at FROM productions WHERE id=$1",[a.job_id]);
    return {content:[{type:"text",text:q.rowCount?JSON.stringify(q.rows[0]):"Produção não encontrada"}],isError:!q.rowCount};
  });
  server.tool("get_episode_result","Retorna o planejamento e links apenas quando houver arquivos finais verificados.",{job_id:z.string().uuid()},async(a)=>{
    const q=await pool.query("SELECT id,status,result FROM productions WHERE id=$1",[a.job_id]);
    if(!q.rowCount)return {content:[{type:"text",text:"Produção não encontrada"}],isError:true};
    const row=q.rows[0];
    return {content:[{type:"text",text:JSON.stringify({id:row.id,status:row.status,result:row.result,final_video_available:false,note:"Esta versão ainda não implementa renderização MP4. Nenhum link de vídeo será inventado."})}]};
  });
  server.tool("list_characters","Lista personagens cadastrados na biblioteca persistente.",{},async()=>{
    const q=await pool.query("SELECT id,name,description,personality,visual_identity,version FROM characters ORDER BY name LIMIT 100");
    return {content:[{type:"text",text:JSON.stringify(q.rows)}]};
  });
  server.tool("get_character","Obtém a ficha técnica de um personagem.",{character_id:z.string().uuid()},async(a)=>{
    const q=await pool.query("SELECT * FROM characters WHERE id=$1",[a.character_id]);
    return {content:[{type:"text",text:q.rowCount?JSON.stringify(q.rows[0]):"Personagem não encontrado"}],isError:!q.rowCount};
  });
  server.tool("list_skills","Lista skills habilitadas na biblioteca.",{},async()=>{
    const q=await pool.query("SELECT id,name,description,category,version FROM skills WHERE enabled=true ORDER BY category,name");
    return {content:[{type:"text",text:JSON.stringify(q.rows)}]};
  });
  server.tool("cancel_job","Cancela uma produção que ainda não terminou.",{job_id:z.string().uuid()},async(a)=>{
    const q=await pool.query("UPDATE productions SET status='cancelled',lease_owner=NULL,lease_until=NULL,updated_at=now() WHERE id=$1 AND status IN('queued','planning','researching','scripting','designing','animating','dubbing','lip_sync','editing','rendering') RETURNING id,status",[a.job_id]);
    return {content:[{type:"text",text:q.rowCount?JSON.stringify(q.rows[0]):"Produção inexistente ou não cancelável"}],isError:!q.rowCount};
  });
  return server;
}
function readBody(req:any):Promise<any>{return new Promise((resolve,reject)=>{let raw="";req.on("data",(chunk:Buffer)=>raw+=chunk);req.on("end",()=>{try{resolve(raw?JSON.parse(raw):undefined)}catch(e){reject(e)}});req.on("error",reject)});}
const http=createServer(async(req,res)=>{
  if(req.url?.split("?")[0]!=="/mcp"){res.writeHead(404).end("Not found");return;}
  try{
    await authorize(req);
    const sid=String(req.headers["mcp-session-id"]??"");
    let transport=sid?sessions.get(sid):undefined;
    if(sid&&!transport){res.writeHead(404).end("MCP session not found");return;}
    if(!transport){
      if(req.method!=="POST"){res.writeHead(400).end("Initialize MCP with POST");return;}
      transport=new StreamableHTTPServerTransport({sessionIdGenerator:()=>randomUUID(),onsessioninitialized:(id)=>sessions.set(id,transport!)});
      transport.onclose=()=>{const id=transport?.sessionId;if(id)sessions.delete(id)};
      await buildServer().connect(transport);
    }
    const body=req.method==="GET"||req.method==="DELETE"?undefined:await readBody(req);
    await transport.handleRequest(req,res,body);
  }catch(e){if(!res.headersSent)res.writeHead(401,{"content-type":"application/json"}).end(JSON.stringify({error:e instanceof Error?e.message:"Unauthorized"}));}
});
http.listen(port,host,()=>console.log("MCP Streamable HTTP listening on "+host+":"+port+"/mcp"));
