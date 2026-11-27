import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ActivityGate } from "@/components/dashboard/publishing-activity";
import { platformName, type PostMetrics } from "@/lib/analytics-providers";
import { getPostAnalytics } from "@/lib/post-analytics";

export const dynamic = "force-dynamic";
export const metadata = { title: "Post analysis" };
export const maxDuration = 60;

const fields: [keyof PostMetrics, string][] = [
  ["views", "Views"], ["impressions", "Impressions"], ["reach", "Reach"],
  ["reactions", "Likes or reactions"], ["comments", "Comments or replies"], ["shares", "Shares or reposts"],
];

export default async function PostAnalyticsPage({ params }: { params: Promise<{ postId: string }> }) {
  const { postId } = await params;
  if (!z.uuid().safeParse(postId).success) notFound();
  const post = await getPostAnalytics(postId);
  if (post === "sign-in") return <ActivityGate />;
  if (!post) notFound();

  return (
    <div className="space-y-6">
      <Link href="/analytics" className="text-sm font-semibold text-brand-300 underline">All post analytics</Link>
      <header className="space-y-2">
        <p className="eyebrow">Post analysis</p>
        <h1 className="line-clamp-3 break-words text-3xl font-bold tracking-tight">{post.title || post.content || "Media post"}</h1>
        {post.publishedAt && <p className="text-sm text-muted">Published <time dateTime={post.publishedAt}>{new Date(post.publishedAt).toISOString().slice(0, 10)}</time></p>}
        <p className="text-base text-muted">Counts come from each platform. A dash means the platform did not return that metric.</p>
      </header>
      <div className="grid gap-4 lg:grid-cols-2">
        {post.destinations.map((destination) => (
          <section key={destination.id} className="rounded-2xl border border-line bg-panel p-5">
            <h2 className="break-words text-lg font-semibold">{destination.accountName}</h2>
            <p className="mt-1 text-sm text-muted">{platformName(destination.platform)} · <span className="capitalize">{destination.status}</span></p>
            <dl className="mt-4 grid grid-cols-2 gap-2">
              {fields.map(([field, label]) => {
                const value = destination.metrics[field];
                return (
                  <div key={field} className="rounded-xl bg-raised p-3">
                    <dt className="text-sm text-secondary">{label}</dt>
                    <dd className="mt-1 text-2xl font-semibold tabular-nums">{value === undefined ? "—" : value.toLocaleString("en")}</dd>
                  </div>
                );
              })}
            </dl>
            {destination.note && <p className="mt-4 text-sm text-muted">{destination.note}</p>}
          </section>
        ))}
        {post.destinations.length === 0 && <p className="text-muted">This post has no recorded destinations.</p>}
      </div>
    </div>
  );
}
