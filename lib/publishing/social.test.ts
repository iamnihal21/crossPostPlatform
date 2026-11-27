import assert from "node:assert/strict";
import test from "node:test";
import { publishSocialPost } from "./social.ts";

test("publishes a Facebook Page photo using the page token", async (t) => {
  const call = t.mock.method(globalThis, "fetch", async () => Response.json({ id: "photo", post_id: "page_post" }));
  const result = await publishSocialPost({
    platform: "facebook", accountId: "page", token: "page-token", content: "Caption",
    media: { type: "image/png", url: "https://example.org/photo" },
  });
  assert.equal(result, "page_post");
  const [[url, request]] = call.mock.calls.map(({ arguments: args }) => args as unknown as [string, RequestInit]);
  assert.match(url, /\/page\/photos$/);
  assert.equal(new Headers(request.headers).get("Authorization"), "Bearer page-token");
  assert.equal((request.body as URLSearchParams).get("url"), "https://example.org/photo");
});

test("creates, checks and publishes an Instagram Reel container", async (t) => {
  const payloads = [{ id: "container" }, { status_code: "FINISHED" }, { id: "reel" }];
  const call = t.mock.method(globalThis, "fetch", async () => Response.json(payloads.shift()));
  assert.equal(await publishSocialPost({
    platform: "instagram", accountId: "ig", token: "page-token", content: "Caption",
    media: { type: "video/mp4", url: "https://example.org/clip" },
  }), "reel");
  const calls = call.mock.calls.map(({ arguments: args }) => args as unknown as [string, RequestInit]);
  assert.match(calls[0][0], /\/ig\/media$/);
  assert.equal((calls[0][1].body as URLSearchParams).get("media_type"), "REELS");
  assert.match(calls[1][0], /\/container\?fields=status_code$/);
  assert.match(calls[2][0], /\/ig\/media_publish$/);
  assert.equal((calls[2][1].body as URLSearchParams).get("creation_id"), "container");
});
