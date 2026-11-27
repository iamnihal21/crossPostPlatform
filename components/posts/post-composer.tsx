"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, CheckCircle2, ImagePlus, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { postMediaLimit, postMediaTypes } from "@/lib/post-schema";
import type { ComposerProject } from "@/lib/posts";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

const platforms: Record<string, string> = { facebook: "Facebook", instagram: "Instagram", linkedin: "LinkedIn", threads: "Threads", x: "X" };
const limits: Record<string, number> = { facebook: 3000, instagram: 2200, linkedin: 3000, threads: 500, x: 280 };
const field = "mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";
type Action = "draft" | "publish" | "schedule";

export function PostComposer({ projects, schedulerReady }: { projects: ComposerProject[]; schedulerReady: boolean }) {
  const router = useRouter();
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [selected, setSelected] = useState<string[]>([]);
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const [mediaId, setMediaId] = useState<string>();
  const accounts = projects.find(({ id }) => id === projectId)?.accounts.filter(({ platform }) => platforms[platform]) ?? [];
  const destinations = accounts.filter(({ id }) => selected.includes(id));
  const metaOnly = Boolean(destinations.length) && destinations.every(({ platform }) => ["facebook", "instagram"].includes(platform));
  const instagram = destinations.some(({ platform }) => platform === "instagram");
  const oversizedInstagramPhoto = instagram && file?.type === "image/jpeg" && file.size > 8 * 1024 * 1024;
  const max = Math.min(3000, ...destinations.map(({ platform }) => limits[platform]));
  const invalid = !selected.length || (!content.trim() && !file) || Array.from(content.trim()).length > max ||
    Boolean(file && !metaOnly) || (instagram && (!file || file.type === "image/png")) || oversizedInstagramPhoto;

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function submit(action: Action) {
    if (busy || invalid) return;
    setMessage(undefined);
    const date = new Date(scheduledFor);
    if (action === "schedule" && (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now())) {
      setMessage({ text: "Choose a date and time in the future.", error: true });
      return;
    }
    setBusy(file && !mediaId ? "Uploading media…" : "Saving post…");
    try {
      let uploadedId = mediaId;
      if (file && !uploadedId) {
        const start = await fetch("/api/posts/media", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: file.type, size: file.size }),
        });
        const ticket = await start.json();
        if (!start.ok) throw new Error(ticket.error ?? "Could not start the upload.");
        const { error } = await createSupabaseBrowserClient().storage.from("post-media")
          .uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type });
        if (error) throw new Error("Upload failed. Check your connection and the storage size limit.");
        uploadedId = ticket.mediaId as string;
        setMediaId(uploadedId);
      }
      setBusy(action === "publish" ? "Publishing…" : "Saving post…");
      const response = await fetch("/api/posts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, content, socialAccountIds: selected, action, mediaId: uploadedId,
          scheduledFor: action === "schedule" ? date.toISOString() : undefined }),
      });
      const result = await response.json() as { status?: string; error?: string; results?: { error?: string }[] };
      const details = result.results?.flatMap(({ error }) => error ? [error] : []).join(" ");
      if (!response.ok && !result.status) throw new Error(result.error ?? "Could not save the post.");
      const messages: Record<string, string> = {
        draft: "Draft saved. Find it in Calendar.", scheduled: "Post scheduled. Find it in Calendar.",
        published: "The selected platforms accepted the post.", publishing: "The publishing worker has picked up your post.",
        partially_failed: "Some destinations failed. Check Overview before choosing where to repost.", failed: "Publishing failed.",
      };
      setMessage({ text: [messages[result.status ?? ""] ?? "Post saved.", details].filter(Boolean).join(" "),
        error: result.status === "failed" || result.status === "partially_failed" });
      if (response.ok && result.status !== "partially_failed") {
        setContent(""); setFile(undefined); setPreview(""); setMediaId(undefined); setScheduledFor("");
      }
      if (result.status === "partially_failed") setSelected([]);
      router.refresh();
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : "Could not save the post." });
    } finally {
      setBusy("");
    }
  }

  if (!projects.length) return <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8">
    <h2 className="text-lg font-semibold">Create a project first</h2>
    <Link href="/projects" className="mt-2 inline-block text-brand-700 underline">Open Projects to assign connected accounts</Link>
  </div>;

  return (
    <form onSubmit={(event) => { event.preventDefault(); void submit("publish"); }}>
      <fieldset disabled={Boolean(busy)} className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.65fr)]">
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <label className="block text-sm font-semibold">Project
            <select className={field} value={projectId} onChange={(event) => { setProjectId(event.target.value); setSelected([]); }}>
              {projects.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold">Caption
            <textarea className={field} rows={6} value={content} maxLength={6000} onChange={(event) => setContent(event.target.value)}
              placeholder="Write the caption for your post…" />
            <span className={`block text-right text-sm ${Array.from(content.trim()).length > max ? "text-rose-700" : "text-slate-500"}`}>
              {Array.from(content.trim()).length} / {max}
            </span>
          </label>
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
            <label className="block text-sm font-semibold">
              <span className="flex items-center gap-2"><ImagePlus className="size-5" /> Add image or video</span>
              <input key={file?.name ?? "empty"} className="mt-3 w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-violet-100 file:px-3 file:py-2 file:font-semibold file:text-violet-800"
                type="file" accept={postMediaTypes.join(",")} onChange={(event) => {
                  const candidate = event.target.files?.[0];
                  if (!candidate) return;
                  if (!postMediaTypes.some((type) => type === candidate.type) || !candidate.size || candidate.size > postMediaLimit) {
                    event.target.value = "";
                    setMessage({ error: true, text: "Choose a JPEG, PNG, or MP4 file up to 50 MB." });
                    return;
                  }
                  setFile(candidate); setPreview(""); setMediaId(undefined); setMessage(undefined);
                }} />
            </label>
            <p className="mt-2 text-sm text-slate-600">One file up to 50 MB. Facebook accepts JPEG, PNG and MP4. Instagram accepts JPEG up to 8 MB or MP4 Reels.</p>
            {file && <div className="mt-3 flex items-center justify-between gap-3 text-sm">
              <span className="truncate">{file.name}</span>
              <button type="button" className="font-semibold text-brand-700 underline" onClick={() => { setFile(undefined); setPreview(""); setMediaId(undefined); }}>Remove</button>
            </div>}
          </div>
          <div className="border-t border-slate-100 pt-4">
            <label className="block text-sm font-semibold">Schedule date and time
              <input className={field} type="datetime-local" value={scheduledFor} disabled={!schedulerReady} onChange={(event) => setScheduledFor(event.target.value)} />
            </label>
            <p className="mt-2 text-sm text-slate-600">{schedulerReady ? "Uses your device’s local time." : "Scheduling becomes available once the publishing worker is configured."}</p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" disabled={invalid || Boolean(busy)} onClick={() => void submit("draft")}>Save draft</Button>
            <Button type="button" variant="secondary" disabled={invalid || !schedulerReady || !scheduledFor || Boolean(busy)} onClick={() => void submit("schedule")}><CalendarClock className="size-4" /> Schedule</Button>
            <Button type="submit" disabled={invalid || Boolean(busy)}><Send className="size-4" /> Publish now</Button>
          </div>
          {busy && <p role="status" className="text-sm text-slate-600">{busy}</p>}
          {message && <p role={message.error ? "alert" : "status"} className={`rounded-lg p-3 text-sm ${message.error ? "bg-rose-50 text-rose-900" : "bg-emerald-50 text-emerald-900"}`}>{message.text}</p>}
        </section>
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold">Publish to</h2>
            <div className="mt-3 grid gap-2">
              {accounts.map((account) => (
                <label key={account.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 has-checked:border-violet-500 has-checked:bg-violet-50">
                  <input type="checkbox" className="size-4 accent-violet-600" checked={selected.includes(account.id)}
                    onChange={(event) => setSelected(event.target.checked ? [...selected, account.id] : selected.filter((id) => id !== account.id))} />
                  <span className="min-w-0"><span className="block truncate font-medium">{account.displayName}</span>
                    <span className="text-sm text-slate-600">{platforms[account.platform]}</span></span>
                </label>
              ))}
              {!accounts.length && <Link className="text-sm text-brand-700 underline" href="/projects">Assign accounts in Projects</Link>}
            </div>
            {file && selected.length > 0 && !metaOnly && <p className="mt-3 text-sm text-amber-800">Choose only Facebook or Instagram accounts for an attachment.</p>}
            {instagram && (!file || file.type === "image/png") && <p className="mt-3 text-sm text-amber-800">Add a JPEG or MP4 to publish to Instagram.</p>}
            {oversizedInstagramPhoto && <p className="mt-3 text-sm text-amber-800">Choose a JPEG that is 8 MB or smaller for Instagram.</p>}
          </section>
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center gap-2 border-b border-slate-100 p-4"><CheckCircle2 className="size-5 text-brand-700" /><h2 className="font-semibold">Post preview</h2></div>
            {preview && (file?.type === "video/mp4" ? <video controls src={preview} className="max-h-80 w-full bg-slate-950" /> :
              <img src={preview} alt="Attached post image" className="max-h-80 w-full bg-slate-50 object-contain" />)}
            <p className="whitespace-pre-wrap break-words p-4 text-base text-slate-700">{content.trim() || "Your caption will appear here."}</p>
          </section>
        </div>
      </fieldset>
    </form>
  );
}
