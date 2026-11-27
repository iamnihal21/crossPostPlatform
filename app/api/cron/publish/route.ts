import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { publishQueuedPost } from "@/lib/posts";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { publishingEnabled } from "@/lib/security-policy";

export const maxDuration = 120;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!publishingEnabled()) return NextResponse.json({ paused: true, checked: 0 });
  const { data, error } = await createSupabaseAdminClient().from("posts").select("id")
    .eq("status", "scheduled").lte("scheduled_for", new Date().toISOString())
    .order("scheduled_for").limit(3);
  if (error) return NextResponse.json({ error: "Could not read the publishing queue." }, { status: 503 });
  const results = await Promise.allSettled(data.map(({ id }) => publishQueuedPost(id)));
  const failed = results.filter((result) => result.status === "rejected").length;
  return NextResponse.json({ checked: data.length, errors: failed }, { status: failed ? 500 : 200 });
}
