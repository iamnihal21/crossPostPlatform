import { isSupabaseConfigured } from "@/lib/env";
import { getDefaultWorkspaceId } from "@/lib/social/connections";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { decryptSecret } from "@/lib/social/crypto";

export async function getPublishingActivity(kind: "overview" | "calendar" | "analytics") {
  if (!isSupabaseConfigured()) return null;
  const auth = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await auth.auth.getUser();
  if (!user) {
    if (authError && authError.name !== "AuthSessionMissingError") throw authError;
    return null;
  }
  const workspace = await getDefaultWorkspaceId(user.id);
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

export async function getRecentMetaEngagement(posts: PublishingActivity[]) {
  const targets = posts.slice(0, 50).flatMap((post) => post.post_targets.map((target) => ({
    ...target, caption: post.title || post.content || "Media post",
  }))).filter((target) => target.status === "published" && target.provider_post_id &&
    (target.platform === "facebook" || target.platform === "instagram")).slice(0, 10);
  if (!targets.length) return [];

  // Only use accounts referenced by already workspace-scoped publishing records.
  const { data: accounts } = await createSupabaseAdminClient().from("social_accounts")
    .select("id,account_token_ciphertext,social_connections!inner(status)")
    .in("id", [...new Set(targets.map((target) => target.social_account_id))])
    .eq("social_connections.status", "active");

  return Promise.all(targets.map(async (target) => {
    const row = { id: target.id, platform: target.platform, caption: target.caption, reactions: null as number | null, comments: null as number | null };
    const ciphertext = accounts?.find((account) => account.id === target.social_account_id)?.account_token_ciphertext;
    if (!ciphertext) return row;
    const isInstagram = target.platform === "instagram";
    try {
      const url = new URL(`https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v24.0"}/${encodeURIComponent(target.provider_post_id)}`);
      url.searchParams.set("fields", isInstagram ? "like_count,comments_count" : "reactions.limit(0).summary(true),comments.limit(0).summary(true)");
      const response = await fetch(url, { headers: { Authorization: `Bearer ${await decryptSecret(ciphertext)}` },
        cache: "no-store", signal: AbortSignal.timeout(4000) });
      if (!response.ok) return row;
      const data = await response.json();
      return { ...row,
        reactions: (isInstagram ? data.like_count : data.reactions?.summary?.total_count) ?? null,
        comments: (isInstagram ? data.comments_count : data.comments?.summary?.total_count) ?? null,
      };
    } catch {
      return row;
    }
  }));
}
