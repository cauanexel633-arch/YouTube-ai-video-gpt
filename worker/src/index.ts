import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { planEpisode } from "../../src/lib/director";
import type { EpisodeRequest } from "../../src/lib/types";

const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_URL?.includes("localhost")?undefined:{rejectUnauthorized:false},max:3});
const worker=process.env.WORKER_ID??"worker-1";
const pause=Number(process.env.WORKER_POLL_MS??2500);
const leaseSeconds=120;

async function log(id:string,level:string,message:string){await pool.query("INSERT INTO production_logs(production_id,level,message) VALUES($1,$2,$3)",[id,level,message]);}
async function claim(){
  const c=await pool.connect();
  try{
    await c.query("BEGIN");
    const q=await c.query("SELECT id,request FROM productions WHERE status='queued' OR(status='planning' AND lease_until<now()) ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1");
    if(!q.rowCount){await c.query("COMMIT");return null;}
    const job=q.rows[0];
    await c.query("UPDATE productions SET status='planning',current_stage='Agente Diretor',lease_owner=$2,lease_until=now()+($3||' seconds')::interval,attempts=attempts+1,updated_at=now() WHERE id=$1",[job.id,worker,String(leaseSeconds)]);
    await c.query("COMMIT");
    return job;
  }catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}
}
async function run(job:{id:string;request:EpisodeRequest}){
  const runId=randomUUID();
  const client=await pool.connect();
  const heartbeat=setInterval(()=>{pool.query("UPDATE productions SET lease_until=now()+interval '120 seconds' WHERE id=$1 AND lease_owner=$2 AND status='planning'",[job.id,worker]).catch(console.error);},30000);
  try{
    await client.query("INSERT INTO agent_runs(id,production_id,agent_name,model,status,input) VALUES($1,$2,'Diretor',$3,'running',$4)",[runId,job.id,process.env.OPENROUTER_MODEL??"openrouter/free",JSON.stringify(job.request)]);
    await log(job.id,"info","Diretor iniciou planejamento");
    const plan=await planEpisode(job.request);
    await client.query("BEGIN");
    for(const scene of plan.scenes){
      await client.query("INSERT INTO scenes(production_id,scene_number,manifest) VALUES($1,$2,$3) ON CONFLICT(production_id,scene_number) DO UPDATE SET manifest=EXCLUDED.manifest",[job.id,scene.number,JSON.stringify(scene)]);
    }
    await client.query("UPDATE agent_runs SET status='completed',finished_at=now(),output=$2 WHERE id=$1",[runId,JSON.stringify(plan)]);
    const updated=await client.query("UPDATE productions SET status='planned',progress=15,current_stage='Bíblia e roteiro prontos',result=$2,lease_owner=NULL,lease_until=NULL,updated_at=now() WHERE id=$1 AND status='planning' AND lease_owner=$3 RETURNING id",[job.id,JSON.stringify({kind:"episode_plan",plan,notice:"Planejamento concluído; não é um vídeo renderizado."}),worker]);
    if(!updated.rowCount)throw new Error("Job cancelado ou lease perdido antes de salvar o planejamento");
    await client.query("COMMIT");
    await log(job.id,"info","Bíblia e roteiro persistidos");
  }catch(e){
    await client.query("ROLLBACK").catch(()=>{});
    const message=e instanceof Error?e.message:String(e);
    await pool.query("UPDATE agent_runs SET status='failed',finished_at=now(),error=$2 WHERE id=$1",[runId,message]).catch(()=>{});
    await pool.query("UPDATE productions SET status=CASE WHEN attempts<max_attempts THEN 'queued' ELSE 'failed' END,error=$2,lease_owner=NULL,lease_until=NULL,updated_at=now() WHERE id=$1 AND status='planning' AND lease_owner=$3",[job.id,message,worker]);
    await log(job.id,"error",message).catch(()=>{});
    console.error(job.id,message);
  }finally{clearInterval(heartbeat);client.release();}
}
async function main(){
  if(!process.env.DATABASE_URL)throw new Error("DATABASE_URL ausente");
  console.log("Worker online:",worker);
  while(true){try{const job=await claim();if(job)await run(job);else await new Promise(r=>setTimeout(r,pause));}catch(e){console.error("worker loop",e);await new Promise(r=>setTimeout(r,pause));}}
}
main().catch(e=>{console.error(e);process.exit(1)});
