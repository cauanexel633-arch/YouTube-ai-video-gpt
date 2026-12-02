import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword, issueSession, sessionCookie } from "@/lib/auth";
export const runtime="nodejs";
const schema=z.object({email:z.string().email().max(254),password:z.string().min(10).max(128),display_name:z.string().trim().min(1).max(80).optional()});
export async function POST(req:Request){try{const parsed=schema.safeParse(await req.json());if(!parsed.success)return NextResponse.json({error:parsed.error.flatten()},{status:400});const x=parsed.data;const q=await db().query("INSERT INTO users(email,display_name,password_hash) VALUES($1,$2,$3) RETURNING id,email,display_name",[x.email.toLowerCase(),x.display_name??null,hashPassword(x.password)]);const token=await issueSession(q.rows[0].id);const response=NextResponse.json({user:q.rows[0]},{status:201});response.headers.set("set-cookie",sessionCookie(token));return response}catch(e){const message=e instanceof Error?e.message:"Registration failed";return NextResponse.json({error:message.includes("duplicate key")?"Este e-mail já possui cadastro":message},{status:message.includes("duplicate key")?409:500})}}
