import { ActivityGate, PublishingActivityList, PublishingSchemaNotice } from "@/components/dashboard/publishing-activity";
import { getPublishingActivity } from "@/lib/publishing-activity";

export const dynamic = "force-dynamic";
export const metadata = { title: "Calendar" };

export default async function CalendarPage() {
  const posts = await getPublishingActivity("calendar");
  return <div className="space-y-6">
    <header><h1 className="text-3xl font-bold tracking-tight">Calendar</h1>
      <p className="mt-2 text-base text-slate-600">View your publishing queue and drafts. Times are shown in UTC.</p></header>
    {posts === "missing-post-title" ? <PublishingSchemaNotice /> : posts ? <PublishingActivityList posts={posts} calendar /> : <ActivityGate />}
  </div>;
}
