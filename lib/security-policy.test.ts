import assert from "node:assert/strict";
import test from "node:test";
import { canManageSocialConnections, canWriteWorkspace, safeReturnPath } from "./security-policy.ts";
import { decodeOAuthSession, encodeOAuthSession, type OAuthSession } from "./social/oauth.ts";
import { encryptSecret } from "./social/crypto.ts";

test("only owners and admins manage provider credentials", () => {
  for (const role of ["owner", "admin"]) assert.equal(canManageSocialConnections(role), true);
  for (const role of ["member", "viewer", undefined]) assert.equal(canManageSocialConnections(role), false);
  assert.equal(canWriteWorkspace("member"), true);
  assert.equal(canWriteWorkspace("viewer"), false);
  assert.equal(canWriteWorkspace(undefined), false);
});

test("auth redirects stay within the Postlane origin", () => {
  const origin = "https://postlane.example";
  assert.equal(safeReturnPath("/projects?tab=active", origin), "/projects?tab=active");
  assert.equal(safeReturnPath(null, origin), "/accounts");
  assert.equal(safeReturnPath("https://example.test", origin), "/accounts");
  assert.equal(safeReturnPath("/\\example.test", origin), "/accounts");
  assert.equal(safeReturnPath("/projects/..//example.test", origin), "/accounts");
});

test("OAuth accepts authenticated session cookies and rejects expired or unrelated ciphertext", async (t) => {
  const previous = process.env.TOKEN_ENCRYPTION_KEY;
  t.after(() => {
    if (previous === undefined) delete process.env.TOKEN_ENCRYPTION_KEY;
    else process.env.TOKEN_ENCRYPTION_KEY = previous;
  });
  process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  const session: OAuthSession = { state: "state", workspaceId: "workspace", userId: "user", provider: "google", createdAt: Date.now() };
  const encrypted = await encodeOAuthSession(session);
  assert.deepEqual(await decodeOAuthSession(encrypted), session);
  assert.equal(await decodeOAuthSession(await encryptSecret(JSON.stringify(session))), null);
  assert.equal(await decodeOAuthSession(await encodeOAuthSession({ ...session, createdAt: Date.now() - 601_000 })), null);
});
