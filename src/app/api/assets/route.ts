import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { signedObjectUrl,deleteObject } from "@/lib/storage";
export const runtime="nodejs";
export async function GET(req:Request){
 const user=await requireUser(req);if(!user)return NextResponse.json({error:"Autenticação necessária"},{status:401});
 try{
  const q=await db().query("SELECT a.id,a.kind,a.storage_key,a.content_type,a.size_bytes,a.metadata,a.created_at,p.id production_id,p.theme,p.status production_status FROM assets a JOIN productions p ON p.id=a.production_id WHERE p.owner_id=$1 AND a.deleted_at IS NULL ORDER BY a.created_at DESC LIMIT 200",[user.id]);
  const assets=await Promise.all(q.rows.map(async item=>{let url:string|null=null;try{url=await signedObjectUrl(item.storage_key,item.kind==="final_video")}catch{}return {...item,url}}));
  return NextResponse.json({assets});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Database unavailable"},{status:503})}
}
export async function DELETE(req:Request){
 const user=await requireUser(req);if(!user)return NextResponse.json({error:"Autenticação necessária"},{status:401});
 const client=await db().connect();
 try{
  const body=await req.json().catch(()=>({})),id=String(body.id??"");if(!id)return NextResponse.json({error:"ID do asset obrigatório"},{status:400});
  await client.query("BEGIN");
  const q=await client.query("SELECT a.id,a.kind,a.storage_key,a.production_id,p.status FROM assets a JOIN productions p ON p.id=a.production_id WHERE a.id=$1 AND p.owner_id=$2 AND a.deleted_at IS NULL FOR UPDATE OF a",[id,user.id]);
  if(!q.rowCount){await client.query("ROLLBACK");return NextResponse.json({error:"Asset não encontrado"},{status:404})}
  const asset=q.rows[0];
  if(["scene_video","final_video"].includes(asset.kind)&&["rendering","render_queued"].includes(asset.status)){await client.query("ROLLBACK");return NextResponse.json({error:"Não é possível remover um vídeo durante a renderização"},{status:409})}
  await deleteObject(asset.storage_key);
  await client.query("DELETE FROM audio_tracks WHERE production_id=$1 AND storage_key=$2",[asset.production_id,asset.storage_key]);
  await client.query("UPDATE assets SET deleted_at=now() WHERE id=$1",[id]);
  if(asset.kind==="final_video")await client.query("UPDATE productions SET result=result-'final_video',updated_at=now() WHERE id=$1",[asset.production_id]);
  await client.query("COMMIT");
  return NextResponse.json({deleted:true,id});
 }catch(e){await client.query("ROLLBACK").catch(()=>{});return NextResponse.json({error:e instanceof Error?e.message:"Falha ao remover asset"},{status:503})}finally{client.release()}
}
