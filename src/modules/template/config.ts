import { z } from "zod";

/**
 * The editable fields every invitation template understands. Templates differ in how they
 * render these, not in which fields exist, so a couple can switch templates without losing
 * anything they typed.
 */
const trimmed = (max: number) => z.string().trim().max(max);
const optional = (max: number) => trimmed(max).optional().default("");

export const scheduleItemSchema = z.object({
  time: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM"),
  label: trimmed(80).min(1),
});

export const weddingConfigSchema = z.object({
  brideName: trimmed(60).min(1, "required"),
  groomName: trimmed(60).min(1, "required"),
  headline: optional(120),
  message: optional(600),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM").default("14:00"),
  calendar: z.enum(["ethiopian", "gregorian", "both"]).default("both"),
  ceremonyVenue: optional(120),
  ceremonyAddress: optional(200),
  receptionVenue: optional(120),
  receptionAddress: optional(200),
  receptionTime: z
    .string()
    .regex(/^(\d{2}:\d{2})?$/)
    .optional()
    .default(""),
  mapUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^https:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)/.test(v), "Paste a Google Maps link")
    .optional()
    .default(""),
  dressCode: optional(120),
  schedule: z.array(scheduleItemSchema).max(12).default([]),
  /** media_assets id of the couple photo, or "" for none. */
  photoId: z.union([z.uuid(), z.literal("")]).optional().default(""),
  accent: z.enum(["gold", "burgundy", "emerald", "charcoal"]).default("gold"),
  sections: z
    .object({
      countdown: z.boolean().default(true),
      schedule: z.boolean().default(true),
      rsvp: z.boolean().default(true),
    })
    .default({ countdown: true, schedule: true, rsvp: true }),
});

export type WeddingConfig = z.infer<typeof weddingConfigSchema>;
export type WeddingConfigInput = z.input<typeof weddingConfigSchema>;
