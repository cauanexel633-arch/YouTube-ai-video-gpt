import { NextResponse } from "next/server";
import { clearSessionCookie, revokeSession } from "@/lib/auth";
export const runtime="nodejs";
export async function POST(req:Request){try{await revokeSession(req);const response=NextResponse.json({ok:true});response.headers.set("set-cookie",clearSessionCookie());return response}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Logout failed"},{status:500})}}
