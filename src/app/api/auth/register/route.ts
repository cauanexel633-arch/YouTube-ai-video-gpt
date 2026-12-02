import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword, issueSession, sessionCookie } from "@/lib/auth";
export const runtime="nodejs";
const schema=z.object({email:z.string().email().max(254),password:z.string().min(10).max(128),display_name:z.string().trim().min(1).max(80).optional()});
export async function POST(req:Request){
 const parsed=schema.safeParse(await req.json());
 if(!parsed.success)return NextResponse.json({error:parsed.error.flatten()},{status:400});
 const x=parsed.data, client=await db().connect();
 try{
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(82411027)");
  const count=await client.query("SELECT count(*)::int AS total FROM users WHERE role='admin' AND password_hash IS NOT NULL");
  const role=Number(count.rows[0].total)===0?"admin":"user";
  const q=await client.query("INSERT INTO users(email,display_name,password_hash,role) VALUES($1,$2,$3,$4) RETURNING id,email,display_name,role",[x.email.toLowerCase(),x.display_name??null,hashPassword(x.password),role]);
  await client.query("COMMIT");
  const token=await issueSession(q.rows[0].id);
  const response=NextResponse.json({user:q.rows[0]},{status:201});
  response.headers.set("set-cookie",sessionCookie(token));
  return response;
 }catch(e){
  await client.query("ROLLBACK").catch(()=>{});
  const message=e instanceof Error?e.message:"Registration failed";
  return NextResponse.json({error:message.includes("duplicate key")?"Este e-mail já possui cadastro":message},{status:message.includes("duplicate key")?409:500});
 }finally{client.release()}
}
