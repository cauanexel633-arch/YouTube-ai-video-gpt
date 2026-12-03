import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { signedObjectUrl,deleteObject,putObject } from "@/lib/storage";
import { randomUUID } from "node:crypto";
export const runtime="nodejs";
export async function GET(req:Request){
 const user=await requireUser(req);if(!user)return NextResponse.json({error:"Autenticação necessária"},{status:401});
 try{
  const q=await db().query("SELECT a.id,a.kind,a.storage_key,a.content_type,a.size_bytes,a.metadata,a.created_at,p.id production_id,p.theme,p.status production_status FROM assets a JOIN productions p ON p.id=a.production_id WHERE p.owner_id=$1 AND a.deleted_at IS NULL ORDER BY a.created_at DESC LIMIT 200",[user.id]);
  const assets=await Promise.all(q.rows.map(async item=>{let url:string|null=null;try{url=await signedObjectUrl(item.storage_key,item.kind==="final_video")}catch{}return {...item,url}}));
  return NextResponse.json({assets});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Database unavailable"},{status:503})}
}

const audioTypes=new Set(["audio/mpeg","audio/wav","audio/x-wav","audio/ogg","audio/mp4","audio/aac"]);
export async function POST(req:Request){
 const user=await requireUser(req);if(!user)return NextResponse.json({error:"Autenticação necessária"},{status:401});
 let uploadedKey:string|undefined;
 try{
  const form=await req.formData(),file=form.get("file"),assetId=String(form.get("asset_id")??"");
  if(!(file instanceof File)||!assetId)return NextResponse.json({error:"Arquivo e asset_id são obrigatórios"},{status:400});
  if(file.size<=0||file.size>25*1024*1024||!audioTypes.has(file.type))return NextResponse.json({error:"Envie áudio MP3, WAV, OGG ou AAC de até 25 MB"},{status:400});
  const old=await db().query("SELECT a.id,a.storage_key,a.production_id,a.metadata FROM assets a JOIN productions p ON p.id=a.production_id JOIN approvals ap ON ap.production_id=p.id AND ap.stage='pre-production' AND ap.status='pending' WHERE a.id=$1 AND a.kind='audio_asset' AND a.deleted_at IS NULL AND p.owner_id=$2 AND p.status='quality_review'",[assetId,user.id]);
  if(!old.rowCount)return NextResponse.json({error:"Somente arquivos de áudio de uma produção sua ainda não aprovada podem ser substituídos."},{status:409});
  const extension=file.name.split(".").pop()?.replace(/[^a-z0-9]/gi,"").toLowerCase()||"audio";
  uploadedKey="productions/"+old.rows[0].production_id+"/audio/uploads/"+randomUUID()+"."+extension;
  const bytes=Buffer.from(await file.arrayBuffer());await putObject(uploadedKey,bytes,file.type);
  const c=await db().connect();
  try{await c.query("BEGIN");const update=await c.query("UPDATE assets SET storage_key=$2,content_type=$3,size_bytes=$4,metadata=COALESCE(metadata,'{}'::jsonb)||$5::jsonb WHERE id=$1 AND deleted_at IS NULL RETURNING id",[assetId,uploadedKey,file.type,bytes.length,JSON.stringify({file_name:file.name,replaced_at:new Date().toISOString()})]);if(!update.rowCount)throw Error("Asset foi removido durante a substituição");await c.query("UPDATE audio_tracks SET storage_key=$2,manifest=COALESCE(manifest,'{}'::jsonb)||$3::jsonb WHERE production_id=$1 AND storage_key=$4",[old.rows[0].production_id,uploadedKey,JSON.stringify({file_name:file.name,content_type:file.type,size_bytes:bytes.length}),old.rows[0].storage_key]);await c.query("COMMIT")}catch(e){await c.query("ROLLBACK");throw e}finally{c.release()}
  await deleteObject(old.rows[0].storage_key).catch(()=>{});
  return NextResponse.json({replaced:true,asset_id:assetId});
 }catch(e){if(uploadedKey)await deleteObject(uploadedKey).catch(()=>{});return NextResponse.json({error:e instanceof Error?e.message:"Falha ao substituir arquivo"},{status:503})}
}

export async function DELETE(req:Request){
 const user=await requireUser(req);if(!user)return NextResponse.json({error:"Autenticação necessária"},{status:401});
 const client=await db().connect();
 try{
  const body=await req.json().catch(()=>({})),id=String(body.id??"");if(!id)return NextResponse.json({error:"ID do asset obrigatório"},{status:400});
  await client.query("BEGIN");
  const q=await client.query("SELECT a.id,a.kind,a.storage_key,a.production_id,p.status,ap.status approval_status FROM assets a JOIN productions p ON p.id=a.production_id LEFT JOIN approvals ap ON ap.production_id=p.id AND ap.stage='pre-production' WHERE a.id=$1 AND p.owner_id=$2 AND a.deleted_at IS NULL FOR UPDATE OF a,p",[id,user.id]);
  if(!q.rowCount){await client.query("ROLLBACK");return NextResponse.json({error:"Asset não encontrado"},{status:404})}
  const asset=q.rows[0];
  if(["rendering","render_queued"].includes(asset.status)||(asset.approval_status==="approved"&&asset.status!=="completed")){await client.query("ROLLBACK");return NextResponse.json({error:"Assets não podem ser removidos durante a aprovação ou renderização"},{status:409})}
  await client.query("DELETE FROM audio_tracks WHERE production_id=$1 AND storage_key=$2",[asset.production_id,asset.storage_key]);
  await client.query("UPDATE assets SET deleted_at=now() WHERE id=$1",[id]);
  if(asset.kind==="final_video")await client.query("UPDATE productions SET result=result-'final_video',updated_at=now() WHERE id=$1",[asset.production_id]);
  await client.query("COMMIT");
  let storageDeleted=true;try{await deleteObject(asset.storage_key)}catch{storageDeleted=false}
  return NextResponse.json({deleted:true,id,storage_deleted:storageDeleted});
 }catch(e){await client.query("ROLLBACK").catch(()=>{});return NextResponse.json({error:e instanceof Error?e.message:"Falha ao remover asset"},{status:503})}finally{client.release()}
}
