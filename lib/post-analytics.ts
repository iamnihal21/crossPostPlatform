import { fetchPlatformPostMetrics, type PostMetrics } from "@/lib/analytics-providers";
import { getActivityWorkspace } from "@/lib/publishing-activity";
import { decryptSecret } from "@/lib/social/crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getValidGoogleAccessToken } from "@/lib/youtube-uploads";

const pageSize = 20;

export async function getPostAnalyticsList(page: number) {
  const workspace = await getActivityWorkspace();
  if (workspace === null) return null;
  if (!workspace) return { posts: [], hasMore: false };
  const from = (page - 1) * pageSize;
  const { data, error } = await createSupabaseAdminClient().from("posts")
    .select("id,title,content,published_at,post_targets(platform,status)")
    .eq("workspace_id", workspace).in("status", ["published", "partially_failed"])
    .order("published_at", { ascending: false, nullsFirst: false }).order("id")
    .range(from, from + pageSize);
  if (error) throw error;
  return { posts: data.slice(0, pageSize), hasMore: data.length > pageSize };
}

type DestinationMetrics = {
  id: string;
  platform: string;
  accountName: string;
  status: string;
  metrics: PostMetrics;
  note?: string;
};

export async function getPostAnalytics(postId: string) {
  const workspace = await getActivityWorkspace();
  if (workspace === null) return "sign-in" as const;
  if (!workspace) return null;
  const admin = createSupabaseAdminClient();
  const { data: post, error } = await admin.from("posts")
    .select("id,title,content,published_at,metadata,post_targets(id,platform,status,provider_post_id,social_account_id)")
    .eq("workspace_id", workspace).eq("id", postId).in("status", ["published", "partially_failed"]).maybeSingle();
  if (error) throw error;
  if (!post) return null;

  const accountIds = [...new Set(post.post_targets.map((target) => target.social_account_id as string))];
  const { data: accounts, error: accountError } = await admin.from("social_accounts")
    .select("id,platform,display_name,account_token_ciphertext,social_connections!inner(id,status,scopes,expires_at,access_token_ciphertext,refresh_token_ciphertext,workspace_id)")
    .eq("workspace_id", workspace).eq("social_connections.workspace_id", workspace).in("id", accountIds);
  if (accountError) throw accountError;

  const destinations: DestinationMetrics[] = [];
  // Keep provider concurrency bounded even for a post with many destinations.
  for (let index = 0; index < post.post_targets.length; index += 5) {
    const batch = post.post_targets.slice(index, index + 5);
    destinations.push(...await Promise.all(batch.map(async (target): Promise<DestinationMetrics> => {
      const account = accounts.find(({ id }) => id === target.social_account_id);
      const row: DestinationMetrics = { id: target.id, platform: target.platform, status: target.status,
        accountName: account?.display_name ?? "Social account", metrics: {} };
      if (target.status !== "published") return { ...row, note: "This destination was not published." };
      if (!target.provider_post_id) return { ...row, note: "The provider did not return a post ID." };
      const connection = account?.social_connections as unknown as {
        id: string; status: string; scopes: string[]; expires_at: string | null;
        access_token_ciphertext: string; refresh_token_ciphertext: string | null;
      } | undefined;
      if (!account || account.platform !== target.platform || !connection || connection.status !== "active") {
        return { ...row, note: "Reconnect this account to load analytics." };
      }
      if (row.platform === "linkedin" && !connection.scopes.includes("r_member_postAnalytics")) {
        return { ...row, note: "LinkedIn requires Member Post Statistics approval and a new authorization before impressions are available." };
      }
      if (row.platform === "threads" && !connection.scopes.includes("threads_manage_insights")) {
        return { ...row, note: "Reconnect Threads and grant the insights permission." };
      }

      const isMeta = row.platform === "facebook" || row.platform === "instagram";
      const ciphertext = isMeta ? account.account_token_ciphertext : connection.access_token_ciphertext;
      if (!ciphertext || (!isMeta && row.platform !== "youtube" && connection.expires_at && Date.parse(connection.expires_at) <= Date.now())) {
        return { ...row, note: "Reconnect this account to refresh its analytics access." };
      }
      try {
        const token = row.platform === "youtube"
          ? await getValidGoogleAccessToken(connection)
          : await decryptSecret(ciphertext);
        const mediaType = (post.metadata as { mediaType?: string } | null)?.mediaType;
        const metrics = await fetchPlatformPostMetrics(row.platform, target.provider_post_id, token, mediaType);
        return { ...row, metrics, note: Object.values(metrics).some((value) => value !== undefined)
          ? undefined
          : "The provider returned no metrics. Check the account permissions or try again later." };
      } catch {
        return { ...row, note: "Analytics are temporarily unavailable for this connection." };
      }
    })));
  }
  return { title: post.title, content: post.content, publishedAt: post.published_at, destinations };
}
