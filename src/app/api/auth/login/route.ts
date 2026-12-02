import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { issueSession, sessionCookie, verifyPassword } from "@/lib/auth";
export const runtime="nodejs";
const schema=z.object({email:z.string().email(),password:z.string().min(1).max(128)});
export async function POST(req:Request){try{const parsed=schema.safeParse(await req.json());if(!parsed.success)return NextResponse.json({error:"E-mail ou senha inválidos"},{status:400});const x=parsed.data;const q=await db().query("SELECT id,email,display_name,password_hash,role FROM users WHERE email=$1",[x.email.toLowerCase()]);if(!q.rowCount||!q.rows[0].password_hash||!verifyPassword(x.password,q.rows[0].password_hash))return NextResponse.json({error:"E-mail ou senha inválidos"},{status:401});const user={id:q.rows[0].id,email:q.rows[0].email,display_name:q.rows[0].display_name,role:q.rows[0].role};const token=await issueSession(user.id);const response=NextResponse.json({user});response.headers.set("set-cookie",sessionCookie(token));return response}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Login failed"},{status:500})}}
