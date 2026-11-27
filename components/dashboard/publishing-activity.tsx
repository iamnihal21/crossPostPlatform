import Link from "next/link";
import { cancelScheduledPost } from "@/app/calendar/actions";
import type { PublishingActivity } from "@/lib/publishing-activity";

export function ActivityGate() {
  return <p className="rounded-xl border border-line bg-panel p-5">Sign in to see your workspace. <Link className="font-semibold text-brand-300 underline" href="/login">Sign in</Link></p>;
}

export function PublishingSchemaNotice() {
  return (
    <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
      <p className="font-semibold">Publishing database update needed</p>
      <p className="mt-2">In your Supabase SQL Editor, apply <code className="break-all">202611190002_youtube_uploads.sql</code>,
        then run <code className="break-all">202611270001_media_scheduling.sql</code> to finish updating the publishing schema. Reload this page when both are applied.</p>
    </div>
  );
}

export function PublishingActivityList({ posts, calendar = false }: { posts: PublishingActivity[]; calendar?: boolean }) {
  if (!posts.length) return <div className="rounded-2xl border border-dashed border-line-strong bg-panel p-8">
    <p>{calendar ? "No posts on your calendar yet." : "No posts in your workspace yet."}</p>
    <Link href="/create" className="mt-2 inline-block font-semibold text-brand-300 underline">Create a post</Link>
  </div>;

  return <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
    {posts.map((post) => {
      const time = post.published_at ?? post.scheduled_for ?? post.created_at;
      const project = post.projects as unknown as { name: string } | null;
      return <li key={post.id} className="flex flex-wrap justify-between gap-3 p-5">
        <div className="min-w-0 max-w-full">
          <p className="line-clamp-2 break-words font-semibold text-ink">{post.title || post.content || "Media post"}</p>
          <p className="mt-1 text-sm text-muted">{project?.name ?? "Project"} · <time dateTime={time}>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(time))} UTC</time></p>
          <ul className="mt-2 flex flex-wrap gap-2 text-sm">
            {post.post_targets.map((target, index) => <li key={index} className="rounded-md bg-raised px-2 py-1 capitalize">{target.platform} · {target.status}</li>)}
          </ul>
          {post.post_targets.map((target, index) => target.error_message && <p key={index} className="mt-2 break-words text-sm text-rose-800">{target.error_message}</p>)}
        </div>
        <div className="space-y-2">
          <p className="rounded-lg bg-brand-50 px-3 py-1 text-sm font-semibold capitalize text-brand-300">{post.status.replaceAll("_", " ")}</p>
          {!calendar && (post.status === "published" || post.status === "partially_failed") &&
            <Link href={`/analytics/${post.id}`} prefetch={false} className="block px-3 text-sm text-brand-300 underline">View analytics</Link>}
          {calendar && post.status === "scheduled" && <form action={cancelScheduledPost}>
            <input type="hidden" name="id" value={post.id} />
            <button className="px-3 py-1 text-sm font-medium text-rose-800 underline" type="submit">Cancel</button>
          </form>}
        </div>
      </li>;
    })}
  </ul>;
}
