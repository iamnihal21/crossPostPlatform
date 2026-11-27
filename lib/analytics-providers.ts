export type PostMetrics = {
  views?: number;
  impressions?: number;
  reach?: number;
  reactions?: number;
  comments?: number;
  shares?: number;
};

export function platformName(platform: string) {
  const names: Record<string, string> = { linkedin: "LinkedIn", youtube: "YouTube", x: "X",
    facebook: "Facebook", instagram: "Instagram", threads: "Threads" };
  return names[platform] ?? platform;
}

type Insight = {
  name: string;
  values?: { value?: unknown }[];
  total_value?: { value?: unknown };
};

function count(value: unknown): number | undefined {
  if (typeof value === "string" && /^\d+$/.test(value)) value = Number(value);
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

async function read<T>(url: URL, token: string, headers?: Record<string, string>): Promise<T | null> {
  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, ...headers },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    });
    return response.ok ? await response.json() as T : null;
  } catch {
    return null;
  }
}

function endpoint(base: string, path: string, parameters: Record<string, string>) {
  const url = new URL(`${base}/${path}`);
  url.search = new URLSearchParams(parameters).toString();
  return url;
}

function metric(data: { data?: Insight[] } | null, name: string) {
  const row = data?.data?.find((item) => item.name === name);
  return count(row?.total_value?.value ?? row?.values?.at(-1)?.value);
}

export async function fetchPlatformPostMetrics(platform: string, externalId: string, token: string, mediaType?: string): Promise<PostMetrics> {
  const id = encodeURIComponent(externalId);
  if (platform === "youtube") {
    const url = endpoint("https://www.googleapis.com/youtube/v3", "videos", { part: "statistics", id: externalId });
    const payload = await read<{ items?: { id: string; statistics?: Record<string, unknown> }[] }>(url, token);
    const stats = payload?.items?.find((item) => item.id === externalId)?.statistics;
    return { views: count(stats?.viewCount), reactions: count(stats?.likeCount), comments: count(stats?.commentCount) };
  }

  if (platform === "x") {
    const url = endpoint("https://api.x.com/2", `tweets/${id}`, { "tweet.fields": "public_metrics" });
    const payload = await read<{ data?: { public_metrics?: Record<string, unknown> } }>(url, token);
    const stats = payload?.data?.public_metrics;
    return { impressions: count(stats?.impression_count), reactions: count(stats?.like_count),
      comments: count(stats?.reply_count), shares: count(stats?.retweet_count) };
  }

  if (platform === "threads") {
    const url = endpoint("https://graph.threads.net/v1.0", `${id}/insights`, { metric: "views,likes,replies,reposts" });
    const stats = await read<{ data?: Insight[] }>(url, token);
    return { views: metric(stats, "views"), reactions: metric(stats, "likes"),
      comments: metric(stats, "replies"), shares: metric(stats, "reposts") };
  }

  if (platform === "linkedin") {
    const type = /^urn:li:(ugcPost|share):\d+$/.exec(externalId)?.[1];
    if (!type) return {};
    const fetchCount = async (queryType: string) => {
      const url = new URL("https://api.linkedin.com/rest/memberCreatorPostAnalytics");
      url.search = `q=entity&entity=(${type === "ugcPost" ? "ugc" : "share"}:${id})&queryType=${queryType}&aggregation=TOTAL`;
      const stats = await read<{ elements?: { count?: unknown }[] }>(url, token, {
        "LinkedIn-Version": process.env.LINKEDIN_API_VERSION || "202611", "X-Restli-Protocol-Version": "2.0.0",
      });
      return count(stats?.elements?.[0]?.count);
    };
    const [impressions, reach] = await Promise.all([fetchCount("IMPRESSION"), fetchCount("MEMBERS_REACHED")]);
    return { impressions, reach };
  }

  const graph = `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v24.0"}`;
  if (platform === "instagram") {
    const [insights, post] = await Promise.all([
      read<{ data?: Insight[] }>(endpoint(graph, `${id}/insights`, { metric: "views,reach" }), token),
      read<{ like_count?: unknown; comments_count?: unknown }>(endpoint(graph, id, { fields: "like_count,comments_count" }), token),
    ]);
    return { views: metric(insights, "views"), reach: metric(insights, "reach"),
      reactions: count(post?.like_count), comments: count(post?.comments_count) };
  }
  if (platform === "facebook") {
    const isVideo = mediaType === "video/mp4";
    const viewsField = isVideo ? "total_video_views" : "post_media_view";
    const [insights, post] = await Promise.all([
      read<{ data?: Insight[] }>(endpoint(graph, `${id}/${isVideo ? "video_insights" : "insights"}`,
        { metric: viewsField, period: "lifetime" }), token),
      read<{ reactions?: { summary?: { total_count?: unknown } }; comments?: { summary?: { total_count?: unknown } } }>(
        endpoint(graph, id, { fields: "reactions.limit(0).summary(true),comments.limit(0).summary(true)" }), token),
    ]);
    return { views: metric(insights, viewsField), reactions: count(post?.reactions?.summary?.total_count),
      comments: count(post?.comments?.summary?.total_count) };
  }
  return {};
}
