import { z } from "zod";

import { detectVideoPlatform, VIDEO_PLATFORMS } from "./video";

const optional = (schema: z.ZodString) =>
  schema.transform((value) => (value === "" ? null : value));

export const listSchema = z
  .object({
    title: z.string().trim().min(1, { error: "required" }).max(120, { error: "titleTooLong" }),
    description: optional(z.string().trim().max(2000, { error: "descriptionTooLong" })),
    is_public: z.boolean(),
    is_ranked: z.boolean(),
    // The video or post the list goes with (all optional).
    video_url: z
      .string()
      .trim()
      // "youtube.com/watch?v=…" without the scheme is accepted as https.
      .transform((value) => (value && !/^[a-z]+:/i.test(value) ? `https://${value}` : value))
      .pipe(
        z
          .string()
          .max(500, { error: "urlInvalid" })
          .refine((value) => value === "" || isWebLink(value), { error: "urlInvalid" }),
      )
      .transform((value) => (value === "" ? null : value)),
    video_title: optional(z.string().trim().max(200, { error: "tooLong" })),
    video_platform: z.enum(["", ...VIDEO_PLATFORMS]),
  })
  .transform((list) => {
    if (!list.video_url) {
      // Without a link, a title or platform would point nowhere.
      return { ...list, video_title: null, video_platform: null };
    }
    return {
      ...list,
      video_platform: list.video_platform || detectVideoPlatform(list.video_url),
    };
  });

/** An absolute http(s) link with a dotted host name (never javascript:, data:…). */
function isWebLink(value: string) {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      url.hostname.includes(".") &&
      !/\s/.test(value)
    );
  } catch {
    return false;
  }
}

export const listNoteSchema = z
  .string()
  .trim()
  .max(500)
  .transform((value) => (value === "" ? null : value));
