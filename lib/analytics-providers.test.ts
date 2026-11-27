import assert from "node:assert/strict";
import test from "node:test";
import { fetchPlatformPostMetrics } from "./analytics-providers.ts";

test("reads YouTube views and preserves zero without inventing impressions", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: URL, options: RequestInit) => {
    assert.equal(url.searchParams.get("part"), "statistics");
    assert.equal(new Headers(options.headers).get("Authorization"), "Bearer unit-token");
    assert.equal(options.method ?? "GET", "GET");
    return Response.json({ items: [{ id: "video", statistics: { viewCount: "0", likeCount: "3" } }] });
  });
  const result = await fetchPlatformPostMetrics("youtube", "video", "unit-token");
  assert.equal(result.views, 0);
  assert.equal(result.reactions, 3);
  assert.equal(result.impressions, undefined);
});

test("keeps Instagram engagement when insights are unavailable", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: URL) => url.pathname.endsWith("/insights")
    ? new Response(null, { status: 403 })
    : Response.json({ like_count: 7, comments_count: 0 }));
  const result = await fetchPlatformPostMetrics("instagram", "123", "unit-token");
  assert.equal(result.views, undefined);
  assert.equal(result.reactions, 7);
  assert.equal(result.comments, 0);
});

test("uses Facebook video insight metrics for a video destination", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: URL) => url.pathname.endsWith("/video_insights")
    ? Response.json({ data: [{ name: "total_video_views", values: [{ value: 19 }] }] })
    : Response.json({}));
  assert.equal((await fetchPlatformPostMetrics("facebook", "123", "unit-token", "video/mp4")).views, 19);
});

test("reads LinkedIn impressions using the Rest.li post entity syntax", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    assert.equal(url.searchParams.get("entity"), "(ugc:urn:li:ugcPost:123)");
    assert.equal(url.searchParams.get("aggregation"), "TOTAL");
    return Response.json({ elements: [{ count: url.searchParams.get("queryType") === "IMPRESSION" ? 42 : 26 }] });
  });
  assert.deepEqual(await fetchPlatformPostMetrics("linkedin", "urn:li:ugcPost:123", "unit-token"), { impressions: 42, reach: 26 });
});

test("reads Threads views and X impressions as different metrics", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: URL) => url.hostname === "graph.threads.net"
    ? Response.json({ data: [{ name: "views", total_value: { value: 23 } }] })
    : Response.json({ data: { public_metrics: { impression_count: 18 } } }));
  assert.equal((await fetchPlatformPostMetrics("threads", "123", "unit-token")).views, 23);
  const x = await fetchPlatformPostMetrics("x", "123", "unit-token");
  assert.equal(x.impressions, 18);
  assert.equal(x.views, undefined);
});
