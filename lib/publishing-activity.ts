import { isSupabaseConfigured } from "@/lib/env";
import { getDefaultWorkspaceId } from "@/lib/social/connections";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getActivityWorkspace() {
  if (!isSupabaseConfigured()) return null;
  const auth = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await auth.auth.getUser();
  if (!user) {
    if (authError && authError.name !== "AuthSessionMissingError") throw authError;
    return null;
  }
  return (await getDefaultWorkspaceId(user.id)) ?? "";
}

export async function getPublishingActivity(kind: "overview" | "calendar" | "analytics") {
  const workspace = await getActivityWorkspace();
  if (workspace === null) return null;
  if (!workspace) return [];
  const query = createSupabaseAdminClient().from("posts")
    .select("id,title,content,status,scheduled_for,created_at,published_at,projects(name),post_targets(id,platform,status,error_message,provider_post_id,social_account_id)")
    .eq("workspace_id", workspace);
  if (kind === "calendar") query.in("status", ["scheduled", "publishing", "draft", "cancelled"]).order("scheduled_for", { ascending: true, nullsFirst: false });
  if (kind === "overview") query.order("created_at", { ascending: false });
  if (kind === "analytics") query.gte("created_at", new Date(Date.now() - 30 * 86400_000).toISOString()).order("created_at", { ascending: false });
  const { data, error } = await query.limit(kind === "analytics" ? 1000 : 50);
  if (error?.code === "42703" && error.message.includes("posts.title")) return "missing-post-title" as const;
  if (error) throw error;
  return data;
}

export type PublishingActivity = Exclude<Awaited<ReturnType<typeof getPublishingActivity>>, null | "missing-post-title">[number];
