import { NextResponse } from "next/server";
import { isServerAiConfigured } from "@/lib/ai/client";
import { isSupabaseConfigured } from "@/lib/storage/supabase-server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "vendorintake",
    aiConfigured: isServerAiConfigured(),
    storageMode: isSupabaseConfigured() ? "supabase" : "local",
    timestamp: new Date().toISOString(),
  });
}
