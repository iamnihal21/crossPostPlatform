import { z } from "zod";

export const postMediaTypes = ["image/jpeg", "image/png", "video/mp4"] as const;
export const postMediaLimit = 50 * 1024 * 1024;

export const postInputSchema = z.object({
  projectId: z.uuid(),
  content: z.string().trim().max(3000, "Posts can contain at most 3,000 characters."),
  socialAccountIds: z.array(z.uuid()).min(1, "Select at least one account.").max(20),
  action: z.enum(["draft", "publish", "schedule"]),
  scheduledFor: z.iso.datetime().optional(),
  mediaId: z.uuid().optional(),
}).refine((post) => Boolean(post.content || post.mediaId), "Write a caption or attach media.")
  .refine((post) => post.action !== "schedule" || Boolean(post.scheduledFor && Date.parse(post.scheduledFor) > Date.now()), "Choose a time in the future.");
