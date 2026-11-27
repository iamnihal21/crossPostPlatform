import type { User } from "@supabase/supabase-js";
import { getErrorMessage } from "@/lib/errors";
import type { z } from "zod";
import { postInputSchema, postMediaLimit, postMediaTypes } from "@/lib/post-schema";
import { publishSocialPost } from "@/lib/publishing/social";
import { publishLinkedInTextPost } from "@/lib/publishing/linkedin";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { assertWorkspaceWriter, ensureDefaultWorkspace, getWorkspaceRole } from "@/lib/social/connections";
import { canWriteWorkspace, publishingEnabled } from "@/lib/security-policy";
import { decryptSecret } from "@/lib/social/crypto";

export type PostInput = z.infer<typeof postInputSchema>;
export type ComposerAccount = { id: string; platform: string; displayName: string; username: string | null };
export type ComposerProject = { id: string; name: string; color: string; accounts: ComposerAccount[] };

export async function getComposerProjects(user: User): Promise<ComposerProject[]> {
  const workspaceId = await ensureDefaultWorkspace(user);
  const admin = createSupabaseAdminClient();
  const { data: projects, error: projectError } = await admin.from("projects").select("id,name,color").eq("workspace_id", workspaceId).eq("status", "active").order("name");
  if (projectError) throw projectError;
  const projectIds = (projects ?? []).map((project) => project.id as string);
  if (!projectIds.length) return [];
  const { data: mappings, error: mappingError } = await admin.from("project_social_accounts").select("project_id,social_account_id,social_accounts(id,platform,display_name,username)").in("project_id", projectIds);
  if (mappingError) throw mappingError;

  return (projects ?? []).map((project) => ({
    id: project.id as string,
    name: project.name as string,
    color: project.color as string,
    accounts: (mappings ?? []).filter((mapping) => mapping.project_id === project.id).flatMap((mapping) => {
      const account = mapping.social_accounts as unknown as { id: string; platform: string; display_name: string; username: string | null } | null;
      return account ? [{ id: account.id, platform: account.platform, displayName: account.display_name, username: account.username }] : [];
    }),
  }));
}

const textLimits: Record<string, number> = { linkedin: 3000, facebook: 3000, instagram: 2200, threads: 500, x: 280 };
type Target = { id: string; social_account_id: string; platform: string; status: string };

async function publishTarget(post: { workspace_id: string; project_id: string; content: string; created_by: string; metadata: { mediaId?: string; mediaType?: string } }, target: Target) {
  const admin = createSupabaseAdminClient();
  const { data: mapping, error: mappingError } = await admin.from("project_social_accounts")
    .select("social_account_id").eq("project_id", post.project_id).eq("social_account_id", target.social_account_id).maybeSingle();
  if (mappingError) throw mappingError;
  if (!mapping) throw new Error("The account is no longer assigned to this project.");

  const { data: account, error } = await admin.from("social_accounts")
    .select("platform,external_account_id,account_token_ciphertext,social_connections!inner(status,access_token_ciphertext,expires_at)")
    .eq("id", target.social_account_id).eq("workspace_id", post.workspace_id).single();
  if (error) throw error;
  const connection = account.social_connections as unknown as { status: string; access_token_ciphertext: string; expires_at: string | null };
  if (connection.status !== "active") throw new Error("Reconnect this account before publishing.");

  const meta = account.platform === "facebook" || account.platform === "instagram";
  const pageToken = meta ? account.account_token_ciphertext as string | null : null;
  if (meta && !pageToken) throw new Error("Reconnect Facebook and grant access to the Page to refresh its publishing token.");
  if (!pageToken && connection.expires_at && Date.parse(connection.expires_at) <= Date.now()) {
    throw new Error("The access token expired. Reconnect the account and try again.");
  }
  const token = await decryptSecret(pageToken ?? connection.access_token_ciphertext);
  if (account.platform === "linkedin") {
    return (await publishLinkedInTextPost({ accessToken: token, personId: account.external_account_id, content: post.content })).providerPostId;
  }

  let media;
  if (post.metadata.mediaId && post.metadata.mediaType) {
    const { data, error } = await admin.storage.from("post-media")
      .createSignedUrl(`${post.created_by}/${post.metadata.mediaId}`, 3600);
    if (error) throw new Error("The attached media is unavailable.");
    media = { type: post.metadata.mediaType, url: data.signedUrl };
  }
  return publishSocialPost({ platform: account.platform, accountId: account.external_account_id, token, content: post.content, media });
}

export async function publishQueuedPost(postId: string) {
  if (!publishingEnabled()) return null;
  const admin = createSupabaseAdminClient();
  const now = new Date().toISOString();
  const { data: post, error } = await admin.from("posts").update({ status: "publishing", updated_at: now })
    .eq("id", postId).eq("status", "scheduled").lte("scheduled_for", now)
    .select("id,workspace_id,project_id,created_by,content,metadata").maybeSingle();
  if (error) throw error;
  if (!post) return null;

  const { data: project, error: projectError } = await admin.from("projects").select("status")
    .eq("id", post.project_id).eq("workspace_id", post.workspace_id).maybeSingle();
  if (projectError) throw projectError;
  const { data: targets, error: targetError } = await admin.from("post_targets").select("id,social_account_id,platform,status").eq("post_id", post.id);
  if (targetError) throw targetError;
  const creatorCanPublish = canWriteWorkspace(await getWorkspaceRole(post.created_by, post.workspace_id));

  const results = await Promise.all((targets as Target[]).map(async (target) => {
    let providerPostId: string | undefined;
    let message: string | undefined;
    try {
      if (project?.status !== "active") throw new Error("The project is archived.");
      if (!creatorCanPublish) throw new Error("The post creator can no longer publish in this workspace.");
      providerPostId = await publishTarget(post, target);
    } catch (error) {
      message = getErrorMessage(error).slice(0, 1000);
    }
    const recordedAt = new Date().toISOString();
    const { error } = await admin.from("post_targets").update({
      status: providerPostId ? "published" : "failed",
      provider_post_id: providerPostId ?? null,
      published_at: providerPostId ? recordedAt : null,
      error_message: message ?? null,
      updated_at: recordedAt,
    }).eq("id", target.id);
    if (error) throw error;
    return { targetId: target.id, ok: Boolean(providerPostId), error: message };
  }));
  const succeeded = results.filter((result) => result.ok).length;
  const status = succeeded === 0 ? "failed" : succeeded === results.length ? "published" : "partially_failed";
  const finishedAt = new Date().toISOString();
  const { error: finishError } = await admin.from("posts").update({
    status, published_at: succeeded ? finishedAt : null, updated_at: finishedAt,
  }).eq("id", postId);
  if (finishError) throw finishError;
  return { postId, status, results };
}

export async function createPost(user: User, input: PostInput) {
  const workspaceId = await ensureDefaultWorkspace(user);
  await assertWorkspaceWriter(user.id, workspaceId);
  if (input.action !== "draft" && !publishingEnabled()) throw new Error("Publishing is paused.");
  const admin = createSupabaseAdminClient();
  const { data: project, error: projectError } = await admin.from("projects").select("id")
    .eq("id", input.projectId).eq("workspace_id", workspaceId).eq("status", "active").maybeSingle();
  if (projectError) throw projectError;
  if (!project) throw new Error("Project not found or archived.");

  const accountIds = [...new Set(input.socialAccountIds)];
  const { data: mappings, error: mappingError } = await admin.from("project_social_accounts")
    .select("social_account_id,social_accounts!inner(platform,workspace_id)").eq("project_id", project.id)
    .eq("social_accounts.workspace_id", workspaceId).in("social_account_id", accountIds);
  if (mappingError) throw mappingError;
  if (mappings?.length !== accountIds.length) throw new Error("Every selected account must be assigned to this project.");
  const targets = mappings.map((mapping) => ({
    social_account_id: mapping.social_account_id,
    platform: (mapping.social_accounts as unknown as { platform: string }).platform,
  }));

  let mediaType: string | undefined;
  let mediaSize = 0;
  if (input.mediaId) {
    const { data, error } = await admin.storage.from("post-media").info(`${user.id}/${input.mediaId}`);
    mediaType = data?.contentType ?? data?.metadata?.mimetype;
    mediaSize = data?.size ?? data?.metadata?.size ?? 0;
    if (error || !data || mediaSize <= 0 || mediaSize > postMediaLimit ||
      !postMediaTypes.some((type) => type === mediaType)) throw new Error("The uploaded media is missing or unsupported.");
  }
  for (const { platform } of targets) {
    const max = textLimits[platform];
    if (!max) throw new Error("Choose the YouTube video composer to upload a Short.");
    if (Array.from(input.content).length > max) throw new Error(`${platform} captions must be at most ${max} characters.`);
    if (mediaType && platform !== "facebook" && platform !== "instagram") {
      throw new Error("Attachments are available for Facebook and Instagram in this composer.");
    }
    if (platform === "instagram" && (!mediaType || mediaType === "image/png")) {
      throw new Error("Instagram requires a JPEG image or MP4 Reel.");
    }
    if (platform === "instagram" && mediaType === "image/jpeg" && mediaSize > 8 * 1024 * 1024) {
      throw new Error("Instagram JPEG photos must be 8 MB or smaller.");
    }
  }

  if (input.action === "schedule" && !process.env.CRON_SECRET) {
    throw new Error("The scheduler is unavailable. Configure CRON_SECRET and the scheduled worker first.");
  }
  const status = input.action === "draft" ? "draft" : "scheduled";
  const { data: postId, error } = await admin.rpc("enqueue_post", {
    p_workspace: workspaceId, p_project: project.id, p_user: user.id, p_content: input.content,
    p_status: status, p_scheduled_for: input.action === "schedule" ? input.scheduledFor : input.action === "publish" ? new Date().toISOString() : null,
    p_metadata: { mediaId: input.mediaId, mediaType }, p_targets: targets,
  });
  if (error) throw error;
  if (input.action === "publish") {
    const result = await publishQueuedPost(postId);
    if (result) return result;
    // A concurrent scheduler may already have claimed the post.
    return { postId: postId as string, status: "publishing" as const, results: [] };
  }
  return { postId: postId as string, status, results: [] };
}
