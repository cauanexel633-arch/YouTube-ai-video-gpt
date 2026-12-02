import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "youtube-ai-video-gpt",
    version: "0.1.0",
    configured: {
      database: Boolean(process.env.DATABASE_URL),
      openrouter: Boolean(process.env.OPENROUTER_API_KEY),
      storage: Boolean(process.env.S3_BUCKET && process.env.S3_ENDPOINT),
      worker: Boolean(process.env.WORKER_SHARED_SECRET)
    }
  });
}
