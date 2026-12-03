import{NextResponse}from"next/server";
import{db}from"@/lib/db";
import{requireAdmin}from"@/lib/auth";
export const runtime="nodejs";
export async function DELETE(req:Request,{params}:{params:Promise<{id:string}>}){const user=await requireAdmin(req);if(!user)return NextResponse.json({error:"Acesso administrativo necessário"},{status:403});try{const{id}=await params;const q=await db().query("UPDATE mcp_tokens SET revoked_at=now() WHERE id=$1 AND owner_id=$2 AND revoked_at IS NULL RETURNING id,name,revoked_at",[id,user.id]);return q.rowCount?NextResponse.json({token:q.rows[0]}):NextResponse.json({error:"Token não encontrado ou já revogado"},{status:404})}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Database unavailable"},{status:503})}}
