import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
export const runtime="nodejs";
export async function GET(req:Request){try{const user=await requireUser(req);return user?NextResponse.json({user}):NextResponse.json({user:null},{status:401})}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Session check failed"},{status:500})}}
