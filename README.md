# Postlane Social Studio

Postlane is a social publishing workspace for managing multiple projects, connected accounts, scheduled posts, and analytics across X, LinkedIn, Instagram, YouTube Shorts, Facebook, and Threads.

The production application is being rebuilt component by component with Next.js and TypeScript. The original static prototype remains in `dist/` as a visual reference while this work is in progress.

## Production features

- Supabase registration and login
- Secure OAuth connections for supported social providers
- Encrypted provider-token storage
- Multi-project creation, account assignment, editing, and archiving
- Project-scoped composer for Facebook Pages, Instagram, LinkedIn, X and Threads, plus direct YouTube uploads
- Calendar with scheduled posts, cancellation and draft history
- Publishing outcomes by platform and recent Facebook and Instagram engagement
- Responsive desktop and mobile layouts

## Production development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

Before committing changes, run:

```bash
npm run typecheck
npm run build
```

## Prototype

The original prototype is a build-free static site. From the repository root, serve the `dist` directory with any static server:

```bash
npx serve dist
```

Then open the local URL printed by the server.

## Project structure

```text
dist/
  index.html       Original prototype markup
  styles.css       Original prototype styles
  app.js           Original prototype interactions
app/               Next.js routes and global styles
components/        Reusable layout, dashboard, and UI components
lib/               Typed navigation and dashboard data
.openai/
  hosting.json     Sites deployment configuration
```

## Integration status

The production code includes secure OAuth connection flows for X, LinkedIn, Facebook/Instagram, Threads, and Google/YouTube. Apply the Supabase migrations and copy `.env.example` to `.env.local` before connecting live accounts. Tokens are encrypted with AES-256-GCM before storage and are never exposed to browser clients.

Apply the SQL files in `supabase/migrations/` in filename order. Existing environments must apply new migrations after pulling changes. Projects require `202611180001_projects.sql`; post drafts and LinkedIn publishing require `202611190001_posts.sql`; YouTube uploads require `202611190002_youtube_uploads.sql`.

Generate the encryption key once and store it in your deployment secret manager:

```bash
openssl rand -base64 32
```

Each provider app must use these callback URL patterns:

```text
https://YOUR_DOMAIN/api/oauth/x/callback
https://YOUR_DOMAIN/api/oauth/linkedin/callback
https://YOUR_DOMAIN/api/oauth/meta/callback
https://YOUR_DOMAIN/api/oauth/threads/callback
https://YOUR_DOMAIN/api/oauth/google/callback
```

### Publishing with Facebook and Instagram

Apply `202611270001_media_scheduling.sql` after the YouTube migration. It creates the private media bucket and the database function that saves a post and its destinations together. In Projects, assign the Facebook Page and linked Instagram professional account to the same project if you want to publish to both. In Create post, choose the project and check the accounts you want.

Facebook supports text, JPEG or PNG photos, and MP4 videos. Instagram requires a JPEG or MP4 Reel. You can attach one file up to 50 MB and preview it before posting. Use a vertical H.264/AAC MP4 for the first Reel test. Facebook and Instagram require the publishing permissions granted during OAuth. If the provider reports an expired token or missing permission, reconnect the account.

LinkedIn, X, and Threads support text in the social composer. YouTube Shorts use the separate video composer and can be uploaded immediately.

### Scheduled publishing

Set a strong `CRON_SECRET` in the Next.js server environment and restart the app. For local tests, run `npm run worker` in a second terminal while `npm run dev` is running. For deployment, configure your hosting scheduler to issue an authenticated `GET /api/cron/publish` every minute with `Authorization: Bearer <CRON_SECRET>`. To trigger a single check manually, with the secret exported in your shell, run:

```bash
curl --fail-with-body -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/publish
```

The worker claims up to three due posts per call. Calendar lists the scheduled time in UTC and allows cancellation until a worker starts publishing. Overview records platform errors. Check the destination account before reposting after a timeout, since a provider may have accepted the request before the response was lost.

## Staging and account security

Apply `202611270002_revoke_social_connections.sql` before deploying the account security update. Workspace owners and admins manage social connections. Members can publish, and viewers cannot write. Disconnecting a provider clears its credentials in Postlane, preserves post history, and cancels scheduled posts with a destination on that connection. To invalidate the provider grant itself, remove Postlane in the provider's connected-app settings. This also helps contain previously issued upload links or requests already handed to a provider.

For a company rollout, set `PUBLISHING_ENABLED=false` on every app and worker instance before connecting production accounts. This pauses new Postlane sends and YouTube upload sessions while keeping drafts and analytics available. It does not recall in-flight provider requests or already-issued upload URLs. Review the queue before setting `PUBLISHING_ENABLED=true`, because overdue scheduled posts become eligible immediately. Existing deployments that omit the flag keep their publishing behavior.

Use the production HTTPS origin as `NEXT_PUBLIC_APP_URL`. Restrict portal sign-ups in Supabase for an internal deployment. Keep `TOKEN_ENCRYPTION_KEY`, the service-role credential, and the scheduler secret server-side. Configure the reverse proxy and monitoring to omit OAuth callback query strings, cookies, authorization headers, and signed URLs.

Before rollout, test with an owner, a viewer, a separate workspace, and disposable social channels. Verify role boundaries, private credential storage, disconnect and provider-side revocation, one immediate publish, and one scheduled publish. Compare views and reach in the native analytics tools before and during a small pilot. Platform algorithms, media and audience behavior determine distribution, so a pilot cannot certify identical reach.

## Per-post analytics

Open Analytics and select a published post, or use View analytics in Overview. Postlane reads current counts by destination using the provider post IDs it has recorded. Older posts published outside of Postlane are outside this history. A dash represents a count that the provider did not return.

YouTube supplies video views. Facebook, Instagram, and Threads supply views where available. X supplies impressions through its post metrics API and requires API read access. LinkedIn impressions and reach require Member Post Statistics access. After approval, set `LINKEDIN_POST_ANALYTICS=true`, restart Postlane, and reconnect LinkedIn to grant `r_member_postAnalytics`. Reconnect Threads if the existing token lacks `threads_manage_insights`. Provider metrics may lag behind publishing, and their definitions vary by platform.

## Live preview

https://postlane-social-studio.shadylotus256.chatgpt.site
