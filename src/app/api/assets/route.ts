import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { signedObjectUrl } from "@/lib/storage";
export const runtime="nodejs";
export async function GET(req:Request){
 const user=await requireUser(req);if(!user)return NextResponse.json({error:"Autenticação necessária"},{status:401});
 try{
  const q=await db().query("SELECT a.id,a.kind,a.storage_key,a.content_type,a.size_bytes,a.metadata,a.created_at,p.id production_id,p.theme FROM assets a JOIN productions p ON p.id=a.production_id WHERE p.owner_id=$1 ORDER BY a.created_at DESC LIMIT 200",[user.id]);
  const assets=await Promise.all(q.rows.map(async item=>{let url:string|null=null;try{url=await signedObjectUrl(item.storage_key,item.kind==="final_video")}catch{}return {...item,url}}));
  return NextResponse.json({assets});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Database unavailable"},{status:503})}
}
