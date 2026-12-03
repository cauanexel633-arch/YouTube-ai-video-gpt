import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { putObject,deleteObject } from "@/lib/storage";
import { z } from "zod";
export const runtime="nodejs";
const MAX_BYTES=25*1024*1024;
const allowed=new Set(["audio/mpeg","audio/wav","audio/x-wav","audio/ogg","audio/mp4","audio/aac"]);

const trackEdit=z.object({track_id:z.string().uuid(),start_seconds:z.number().min(0).max(1800),duration_seconds:z.number().positive().max(1800).nullable().optional(),gain_db:z.number().min(-24).max(6)});
export async function PATCH(req:Request){
 const user=await requireUser(req);if(!user)return NextResponse.json({error:"Autenticação necessária"},{status:401});
 const c=await db().connect();
 try{const p=trackEdit.safeParse(await req.json());if(!p.success)return NextResponse.json({error:p.error.flatten()},{status:400});const x=p.data;await c.query("BEGIN");
  const q=await c.query("SELECT a.id,COALESCE((s.manifest->>'duration_seconds')::numeric,0) scene_duration FROM audio_tracks a JOIN productions pr ON pr.id=a.production_id JOIN approvals ap ON ap.production_id=pr.id AND ap.stage='pre-production' AND ap.status='pending' JOIN scenes s ON s.id=a.scene_id WHERE a.id=$1 AND a.kind IN ('music','sfx') AND pr.owner_id=$2 AND pr.status='quality_review' FOR UPDATE OF pr",[x.track_id,user.id]);
  if(!q.rowCount){await c.query("ROLLBACK");return NextResponse.json({error:"Faixa não encontrada ou produção já aprovada"},{status:404})}
  const sceneDuration=Number(q.rows[0].scene_duration);if(sceneDuration>0&&(x.start_seconds>=sceneDuration||(x.duration_seconds!==undefined&&x.duration_seconds!==null&&x.start_seconds+x.duration_seconds>sceneDuration))){await c.query("ROLLBACK");return NextResponse.json({error:"Cue e duração devem caber dentro da cena"},{status:400})}
  const updated=await c.query("UPDATE audio_tracks SET start_seconds=$2,duration_seconds=$3,gain_db=$4 WHERE id=$1 RETURNING id,start_seconds,duration_seconds,gain_db",[x.track_id,x.start_seconds,x.duration_seconds??null,x.gain_db]);await c.query("COMMIT");return NextResponse.json({track:updated.rows[0]});
 }catch(e){await c.query("ROLLBACK").catch(()=>{});return NextResponse.json({error:e instanceof Error?e.message:"Falha ao editar faixa"},{status:503})}finally{c.release()}
}

export async function POST(req:Request){
 const user=await requireUser(req);if(!user)return NextResponse.json({error:"Autenticação necessária"},{status:401});
 let uploadedKey:string|undefined;
 try{
  const form=await req.formData();
  const file=form.get("file"),productionId=String(form.get("production_id")??""),sceneNumber=Number(form.get("scene_number"));
  const kind=String(form.get("kind")??"music"),sourceType=String(form.get("source_type")??"");
  const licenseName=String(form.get("license_name")??""),licenseUrl=String(form.get("license_url")??"");
  const rightsConfirmed=String(form.get("rights_confirmed")??"")==="true";
  const startSeconds=Number(form.get("start_seconds")??0),gainDb=Number(form.get("gain_db")??0);
  if(!(file instanceof File))return NextResponse.json({error:"Selecione um arquivo de áudio"},{status:400});
  if(!productionId)return NextResponse.json({error:"Produção obrigatória"},{status:400});
  if(!Number.isInteger(sceneNumber)||sceneNumber<1)return NextResponse.json({error:"Informe o número da cena"},{status:400});
  if(!["music","sfx"].includes(kind))return NextResponse.json({error:"Tipo deve ser music ou sfx"},{status:400});
  if(!["original","licensed"].includes(sourceType)||!rightsConfirmed)return NextResponse.json({error:"Confirme que possui os direitos de uso do áudio"},{status:400});
  if(sourceType==="licensed"&&!licenseName.trim())return NextResponse.json({error:"Informe o nome da licença ou titular"},{status:400});
  if(licenseUrl){try{const url=new URL(licenseUrl);if(url.protocol!=="https:")throw Error()}catch{return NextResponse.json({error:"A URL da licença deve ser HTTPS válida"},{status:400})}}
  if(!Number.isFinite(startSeconds)||startSeconds<0||!Number.isFinite(gainDb)||gainDb< -24||gainDb>6)return NextResponse.json({error:"Cue ou ganho fora dos limites"},{status:400});
  if(file.size<=0||file.size>MAX_BYTES||!allowed.has(file.type))return NextResponse.json({error:"Formato não suportado ou arquivo maior que 25 MB"},{status:400});
  const owner=await db().query("SELECT p.id FROM productions p JOIN approvals a ON a.production_id=p.id AND a.stage='pre-production' AND a.status='pending' WHERE p.id=$1 AND p.owner_id=$2 AND p.status='quality_review'",[productionId,user.id]);
  if(!owner.rowCount)return NextResponse.json({error:"Produção não encontrada ou não está aguardando aprovação; adicione áudio antes de aprovar."},{status:409});
  const scene=await db().query("SELECT id,COALESCE((manifest->>'duration_seconds')::numeric,0) scene_duration FROM scenes WHERE production_id=$1 AND scene_number=$2",[productionId,sceneNumber]);
  if(!scene.rowCount)return NextResponse.json({error:"Cena não encontrada"},{status:404});
  if(Number(scene.rows[0].scene_duration)>0&&startSeconds>=Number(scene.rows[0].scene_duration))return NextResponse.json({error:"O início da faixa precisa estar dentro da duração da cena"},{status:400});
  const extension=file.name.split(".").pop()?.replace(/[^a-z0-9]/gi,"").toLowerCase()||"audio";
  const key="productions/"+productionId+"/audio/uploads/"+randomUUID()+"."+extension;uploadedKey=key;
  const bytes=Buffer.from(await file.arrayBuffer());
  await putObject(key,bytes,file.type);
  const c=await db().connect();
  try{
   await c.query("BEGIN");
   const gate=await c.query("SELECT p.id FROM productions p JOIN approvals a ON a.production_id=p.id AND a.stage='pre-production' AND a.status='pending' WHERE p.id=$1 AND p.owner_id=$2 AND p.status='quality_review' FOR UPDATE OF p",[productionId,user.id]);if(!gate.rowCount)throw Error("A produção foi aprovada antes de concluir o upload");
   const asset=await c.query("INSERT INTO assets(production_id,kind,storage_key,content_type,size_bytes,metadata) VALUES($1,'audio_asset',$2,$3,$4,$5) RETURNING id",[productionId,key,file.type,bytes.length,JSON.stringify({file_name:file.name,source_type:sourceType,license_name:licenseName||"Original",license_url:licenseUrl||null})]);
   const track=await c.query("INSERT INTO audio_tracks(production_id,scene_id,kind,language,storage_key,manifest,license_name,license_url,source_type,start_seconds,gain_db) VALUES($1,$2,$3,'pt-BR',$4,$5,$6,$7,$8,$9,$10) RETURNING id",[productionId,scene.rows[0].id,kind,key,JSON.stringify({file_name:file.name,content_type:file.type,size_bytes:bytes.length}),licenseName||"Original",licenseUrl||null,sourceType,startSeconds,gainDb]);
   await c.query("COMMIT");uploadedKey=undefined;
   return NextResponse.json({asset_id:asset.rows[0].id,track_id:track.rows[0].id,storage_key:key},{status:201});
  }catch(e){await c.query("ROLLBACK");throw e}finally{c.release()}
 }catch(e){if(uploadedKey)await deleteObject(uploadedKey).catch(()=>{});return NextResponse.json({error:e instanceof Error?e.message:"Falha ao enviar áudio"},{status:500})}
}
