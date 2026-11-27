import { ActivityGate, PublishingSchemaNotice } from "@/components/dashboard/publishing-activity";
import { getPublishingActivity, getRecentMetaEngagement } from "@/lib/publishing-activity";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analytics" };

export default async function AnalyticsPage() {
  const posts = await getPublishingActivity("analytics");
  if (posts === "missing-post-title") return <div className="space-y-6">
    <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
    <PublishingSchemaNotice />
  </div>;
  const engagement = posts ? await getRecentMetaEngagement(posts) : [];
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
      <p className="mt-2 text-base text-slate-600">Publishing outcomes by platform for posts created in the last 30 days, up to the latest 1,000 posts.</p></header>
    {posts === null ? <ActivityGate /> : totals.size === 0
      ? <p className="rounded-xl border border-slate-200 bg-white p-5">Your publishing results will appear here after your first post.</p>
      : <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left">
          <thead className="bg-slate-50 text-sm text-slate-700"><tr><th scope="col" className="p-4">Platform</th><th scope="col" className="p-4">Published</th><th scope="col" className="p-4">Failed</th></tr></thead>
          <tbody className="divide-y divide-slate-200">
            {[...totals].sort(([a], [b]) => a.localeCompare(b)).map(([platform, counts]) =>
              <tr key={platform}><th scope="row" className="p-4 font-medium capitalize">{platform}</th><td className="p-4 tabular-nums">{counts.published}</td><td className="p-4 tabular-nums">{counts.failed}</td></tr>)}
          </tbody>
        </table>
      </div>}
    {engagement.length > 0 && <section className="space-y-3" aria-label="Recent Meta engagement">
      <div><h2 className="text-lg font-semibold">Recent Facebook and Instagram engagement</h2>
        <p className="mt-1 text-sm text-slate-600">Counts are fetched from Meta for up to 10 recent posts. A dash means Meta did not return that metric.</p></div>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left">
          <thead className="bg-slate-50 text-sm text-slate-700"><tr><th scope="col" className="p-4">Post</th><th scope="col" className="p-4">Likes or reactions</th><th scope="col" className="p-4">Comments</th></tr></thead>
          <tbody className="divide-y divide-slate-200">{engagement.map((row) => (
            <tr key={row.id}><th scope="row" className="p-4 font-medium"><span className="line-clamp-2 break-words">{row.caption}</span>
              <span className="text-sm capitalize text-slate-600">{row.platform}</span></th>
              <td className="p-4 tabular-nums">{row.reactions ?? "—"}</td><td className="p-4 tabular-nums">{row.comments ?? "—"}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </section>}
  </div>;
}
