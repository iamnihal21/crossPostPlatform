import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { youtubeUploadCompleteSchema } from "@/lib/youtube-schema";
import { finishYouTubeUpload } from "@/lib/youtube-uploads";

export async function PATCH(request: NextRequest, context: { params: Promise<{ targetId: string }> }) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    const parsed = youtubeUploadCompleteSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid upload result." }, { status: 400 });
    const { targetId } = await context.params;
    if (!z.uuid().safeParse(targetId).success) return NextResponse.json({ error: "Upload not found." }, { status: 404 });
    return NextResponse.json(await finishYouTubeUpload(user, targetId, parsed.data));
  } catch {
    console.error("YouTube upload completion failed");
    return NextResponse.json({ error: "Could not confirm the upload. Check YouTube Studio before retrying." }, { status: 500 });
  }
}
