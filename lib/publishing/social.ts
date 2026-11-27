type Media = { type: string; url: string };
type ProviderResponse = {
  id?: string;
  post_id?: string;
  status_code?: string;
  data?: { id?: string };
  error?: { code?: number };
};

async function providerRequest(url: string, token: string, body?: Record<string, string>, json = false) {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body && { "Content-Type": json ? "application/json" : "application/x-www-form-urlencoded" }),
    },
    body: body ? (json ? JSON.stringify(body) : new URLSearchParams(body)) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  const result = await response.json().catch(() => ({})) as ProviderResponse;
  if (!response.ok || result.error) {
    const code = typeof result.error?.code === "number" ? `, provider code ${result.error.code}` : "";
    throw new Error(`The provider rejected the request (HTTP ${response.status}${code}).`);
  }
  return result;
}

function requireId(id?: string) {
  if (!id) throw new Error("The provider did not return a post ID. Check the account before trying again.");
  return id;
}

export async function publishSocialPost(input: {
  platform: string;
  accountId: string;
  token: string;
  content: string;
  media?: Media;
}) {
  const { platform, accountId, token, content, media } = input;
  const graph = `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v24.0"}`;
  const account = encodeURIComponent(accountId);
  const video = media?.type === "video/mp4";

  if (platform === "facebook") {
    if (!media) return requireId((await providerRequest(`${graph}/${account}/feed`, token, { message: content })).id);
    if (video) {
      const videoGraph = graph.replace("graph.facebook.com", "graph-video.facebook.com");
      return requireId((await providerRequest(`${videoGraph}/${account}/videos`, token, { file_url: media.url, description: content })).id);
    }
    const result = await providerRequest(`${graph}/${account}/photos`, token, { url: media.url, message: content });
    return requireId(result.post_id ?? result.id);
  }

  if (platform === "instagram" && media) {
    const container = await providerRequest(`${graph}/${account}/media`, token, {
      caption: content,
      ...(video ? { media_type: "REELS", video_url: media.url, share_to_feed: "true" } : { image_url: media.url }),
    });
    const creationId = requireId(container.id);
    const processingDeadline = Date.now() + 55_000;
    for (let attempt = 0; attempt < 10 && Date.now() < processingDeadline; attempt++) {
      if (attempt) await new Promise((resolve) => setTimeout(resolve, 5000));
      const { status_code } = await providerRequest(`${graph}/${encodeURIComponent(creationId)}?fields=status_code`, token);
      if (status_code === "FINISHED") {
        return requireId((await providerRequest(`${graph}/${account}/media_publish`, token, { creation_id: creationId })).id);
      }
      if (status_code === "ERROR" || status_code === "EXPIRED") throw new Error("Instagram could not process this file. Check its format and dimensions.");
    }
    throw new Error("Instagram media processing exceeded the publishing window.");
  }

  if (platform === "threads") {
    const base = `https://graph.threads.net/v1.0/${account}`;
    const container = await providerRequest(`${base}/threads`, token, { media_type: "TEXT", text: content });
    return requireId((await providerRequest(`${base}/threads_publish`, token, { creation_id: requireId(container.id) })).id);
  }

  if (platform === "x") {
    const result = await providerRequest("https://api.x.com/2/tweets", token, { text: content }, true);
    return requireId(result.data?.id);
  }

  throw new Error("This post format is unavailable for the selected account.");
}
