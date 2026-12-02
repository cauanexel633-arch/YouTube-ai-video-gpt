import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
export const runtime="nodejs";
const schema=z.object({
  model:z.string().min(1).max(160),
  fallback_models:z.array(z.string().min(1).max(160)).max(8),
  rpm:z.number().int().min(1).max(120),
  timeout_ms:z.number().int().min(10000).max(180000),
  retries:z.number().int().min(0).max(3),
  cache_ttl_ms:z.number().int().min(0).max(86400000)
});
export async function GET(req:Request){
  const user=await requireAdmin(req);if(!user)return NextResponse.json({error:"Acesso administrativo necessário"},{status:403});
  try{const q=await db().query("SELECT config,enabled FROM provider_configs WHERE provider='openrouter' AND capability='chat' LIMIT 1");
    return NextResponse.json({config:q.rows[0]?.config??{model:process.env.OPENROUTER_MODEL??"openrouter/free",fallback_models:(process.env.OPENROUTER_FALLBACK_MODELS??"openrouter/free").split(",").filter(Boolean),rpm:Number(process.env.OPENROUTER_RPM??30),timeout_ms:Number(process.env.AI_TIMEOUT_MS??90000),retries:Number(process.env.AI_RETRIES_PER_MODEL??1),cache_ttl_ms:Number(process.env.AI_CACHE_TTL_MS??300000)},enabled:q.rows[0]?.enabled??true});
  }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Database unavailable"},{status:503})}
}
export async function PUT(req:Request){
  const user=await requireAdmin(req);if(!user)return NextResponse.json({error:"Acesso administrativo necessário"},{status:403});
  const parsed=schema.safeParse(await req.json());if(!parsed.success)return NextResponse.json({error:parsed.error.flatten()},{status:400});
  try{const q=await db().query("INSERT INTO provider_configs(provider,capability,config,enabled) VALUES('openrouter','chat',$1,true) ON CONFLICT(provider,capability) DO UPDATE SET config=EXCLUDED.config,enabled=true RETURNING config,enabled",[JSON.stringify(parsed.data)]);return NextResponse.json(q.rows[0])}
  catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Database unavailable"},{status:503})}
}
