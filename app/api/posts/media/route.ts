import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { postMediaLimit, postMediaTypes } from "@/lib/post-schema";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ensureDefaultWorkspace, getWorkspaceRole } from "@/lib/social/connections";
import { canWriteWorkspace } from "@/lib/security-policy";

const uploadInput = z.object({
  type: z.enum(postMediaTypes),
  size: z.number().int().positive().max(postMediaLimit),
});

export async function POST(request: NextRequest) {
  const auth = await createSupabaseServerClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to upload media." }, { status: 401 });
  const workspaceId = await ensureDefaultWorkspace(user);
  if (!canWriteWorkspace(await getWorkspaceRole(user.id, workspaceId))) {
    return NextResponse.json({ error: "You do not have permission to upload media." }, { status: 403 });
  }
  const input = uploadInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Choose a JPEG, PNG, or MP4 under 50 MB." }, { status: 400 });

  const mediaId = crypto.randomUUID();
  const { data, error } = await createSupabaseAdminClient().storage
    .from("post-media").createSignedUploadUrl(`${user.id}/${mediaId}`);
  if (error) return NextResponse.json({ error: "Could not prepare the upload. Check that the post-media migration is applied." }, { status: 503 });
  return NextResponse.json({ mediaId, path: data.path, token: data.token }, { headers: { "Cache-Control": "no-store" } });
}
