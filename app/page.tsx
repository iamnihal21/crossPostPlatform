import Link from "next/link";
import { ActivityGate, PublishingActivityList, PublishingSchemaNotice } from "@/components/dashboard/publishing-activity";
import { getPublishingActivity } from "@/lib/publishing-activity";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const posts = await getPublishingActivity("overview");
  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="eyebrow">Publishing workspace</p><h1 className="mt-2 text-3xl font-bold tracking-tight">Overview</h1>
        <p className="mt-2 text-base text-slate-600">See what you’ve drafted, scheduled and published across your projects.</p></div>
      <Link href="/create" className="rounded-xl bg-brand-600 px-4 py-2.5 font-semibold text-white hover:bg-brand-700">Create post</Link>
    </header>
    <section aria-label="Recent posts" className="space-y-3">
      <h2 className="text-lg font-semibold">Recent posts</h2>
      {posts === "missing-post-title" ? <PublishingSchemaNotice /> : posts ? <PublishingActivityList posts={posts} /> : <ActivityGate />}
    </section>
  </div>;
}
