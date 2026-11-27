import Link from "next/link";
import { ActivityGate, PublishingSchemaNotice } from "@/components/dashboard/publishing-activity";
import { getPublishingActivity } from "@/lib/publishing-activity";
import { getPostAnalyticsList } from "@/lib/post-analytics";
import { platformName } from "@/lib/analytics-providers";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analytics" };

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const requestedPage = Number((await searchParams).page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 100_000 ? requestedPage : 1;
  const posts = await getPublishingActivity("analytics");
  if (posts === "missing-post-title") return <div className="space-y-6">
    <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
    <PublishingSchemaNotice />
  </div>;
  const library = posts === null ? null : await getPostAnalyticsList(page);
  const totals = new Map<string, { published: number; failed: number }>();
  for (const post of posts ?? []) {
    for (const { platform, status } of post.post_targets) {
      if (status !== "published" && status !== "failed") continue;
      const counts = totals.get(platform) ?? { published: 0, failed: 0 };
      if (status === "published") counts.published++;
      else counts.failed++;
      totals.set(platform, counts);
    }
  }
  return <div className="space-y-6">
    <header><h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
      <p className="mt-2 text-base text-muted">Publishing outcomes by platform for posts created in the last 30 days, up to the latest 1,000 posts.</p></header>
    {posts === null ? <ActivityGate /> : totals.size === 0
      ? <p className="rounded-xl border border-line bg-panel p-5">Your publishing results will appear here after your first post.</p>
      : <div className="overflow-x-auto rounded-2xl border border-line bg-panel">
        <table className="w-full text-left">
          <thead className="bg-canvas text-sm text-secondary"><tr><th scope="col" className="p-4">Platform</th><th scope="col" className="p-4">Published</th><th scope="col" className="p-4">Failed</th></tr></thead>
          <tbody className="divide-y divide-line">
            {[...totals].sort(([a], [b]) => a.localeCompare(b)).map(([platform, counts]) =>
              <tr key={platform}><th scope="row" className="p-4 font-medium capitalize">{platform}</th><td className="p-4 tabular-nums">{counts.published}</td><td className="p-4 tabular-nums">{counts.failed}</td></tr>)}
          </tbody>
        </table>
      </div>}
    {library && <section className="space-y-3" aria-labelledby="published-posts">
      <div>
        <h2 id="published-posts" className="text-xl font-semibold">Post analysis</h2>
        <p className="mt-1 text-sm text-muted">Open a post to see metrics for each account it was published to.</p>
      </div>
      {library.posts.length === 0 && <p className="rounded-xl border border-line bg-panel p-5">{page === 1 ? "Publish a post in Postlane to see its analytics here." : "There are no posts on this page."}</p>}
      {library.posts.length > 0 && <ul className="divide-y divide-line rounded-2xl border border-line bg-panel">
        {library.posts.map((post) => (
          <li key={post.id}>
            <Link href={`/analytics/${post.id}`} prefetch={false} className="block rounded-xl p-4 hover:bg-raised">
              <span className="line-clamp-2 break-words font-semibold text-ink">{post.title || post.content || "Media post"}</span>
              <span className="mt-1 block text-sm text-muted">
                {post.published_at && `${new Date(post.published_at).toISOString().slice(0, 10)} · `}
                {[...new Set(post.post_targets.filter((target) => target.status === "published").map((target) => platformName(target.platform)))].join(", ")}
              </span>
            </Link>
          </li>
        ))}
      </ul>}
      {(page > 1 || library.hasMore) && <nav className="flex items-center gap-4 text-sm" aria-label="Post analysis pages">
        {page > 1 && <Link className="text-brand-300 underline" href={`/analytics?page=${page - 1}`}>Previous page</Link>}
        <span className="text-muted">Page {page}</span>
        {library.hasMore && <Link className="text-brand-300 underline" href={`/analytics?page=${page + 1}`}>Next page</Link>}
      </nav>}
    </section>}
  </div>;
}
