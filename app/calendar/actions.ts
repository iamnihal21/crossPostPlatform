"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertWorkspaceWriter, getDefaultWorkspaceId } from "@/lib/social/connections";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function cancelScheduledPost(formData: FormData) {
  const id = z.uuid().parse(formData.get("id"));
  const auth = await createSupabaseServerClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) throw new Error("Sign in to cancel a scheduled post.");
  const workspace = await getDefaultWorkspaceId(user.id);
  if (!workspace) return;
  await assertWorkspaceWriter(user.id, workspace);
  const { error } = await createSupabaseAdminClient().from("posts").update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", id).eq("workspace_id", workspace).eq("status", "scheduled");
  if (error) throw error;
  revalidatePath("/calendar");
  revalidatePath("/");
}
