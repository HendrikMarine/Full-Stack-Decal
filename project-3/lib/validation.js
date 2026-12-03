import { z } from "zod";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date");

// Empty form fields become null.
const optText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

const optDate = z
  .union([dateStr, z.literal("")])
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

const optUrl = z
  .string()
  .trim()
  .max(500)
  .transform((v) => (v === "" ? null : v))
  .refine((v) => v === null || /^https?:\/\/\S+$/i.test(v), "Start the link with http:// or https://")
  .nullable()
  .optional();

const uuid = z.string().uuid("Invalid id");
const optUuid = z
  .union([uuid, z.literal("")])
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

export const trackEnum = z.enum(["pe", "consulting", "ib", "data_science", "other"]);
export const stageEnum = z.enum(["wishlist", "applied", "interview", "offer", "rejected"]);
export const interactionTypeEnum = z.enum(["coffee_chat", "call", "email", "linkedin", "event"]);

const contactFields = {
  full_name: z.string().trim().min(1, "Name is required").max(120),
  title: optText(120),
  firm_name: optText(120),
  email: z
    .string()
    .trim()
    .max(200)
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email")
    .nullable()
    .optional(),
  linkedin_url: optUrl,
  track: trackEnum.default("other"),
  warmth: z.coerce.number().int().min(1).max(3).default(1),
  how_met: optText(300),
  cadence_days: z
    .union([z.coerce.number().int().min(1, "At least 1 day").max(365, "At most 365 days"), z.literal(""), z.null()])
    .transform((v) => (v === "" ? null : v))
    .optional(),
};

export const contactCreate = z.object(contactFields);
export const contactUpdate = z.object(contactFields).partial();

export const interactionCreate = z.object({
  type: interactionTypeEnum,
  occurred_on: dateStr,
  notes: optText(4000),
  takeaways: z.array(z.string().trim().max(300)).max(20).default([]).transform((a) => a.filter(Boolean)),
});
export const interactionUpdate = interactionCreate.partial();

export const snoozeBody = z.object({ days: z.union([z.literal(3), z.literal(7), z.literal(14)]) });

export const applicationCreate = z.object({
  firm_name: optText(120),
  role_title: z.string().trim().min(1, "Role is required").max(160),
  season: z.string().trim().min(1, "Season is required").max(40),
  stage: stageEnum.default("wishlist"),
  deadline: optDate,
  applied_on: optDate,
  referral_contact_id: optUuid,
  link: optUrl,
  notes: optText(2000),
});
export const applicationUpdate = applicationCreate.partial();

export const firmUpdate = z.object({
  name: z.string().trim().min(1, "Name is required").max(120).optional(),
  industry: optText(80),
  website: optUrl,
  notes: optText(4000),
});

export const profileUpdate = z.object({
  full_name: optText(120),
  tracks: z.array(trackEnum).max(5).optional(),
  default_cadence_days: z.coerce.number().int().min(1, "At least 1 day").max(365, "At most 365 days").optional(),
  reminder_email_enabled: z.boolean().optional(),
  reminder_frequency: z.enum(["daily", "weekly"]).optional(),
  timezone: z.string().min(1).max(100).optional(),
  onboarding_completed: z.boolean().optional(),
});

export const importRow = z.object({
  full_name: z.string().trim().min(1),
  title: optText(120),
  firm: optText(120),
  email: optText(200),
  linkedin_url: optText(500),
  track: z
    .string()
    .trim()
    .toLowerCase()
    .transform((v) => v.replace(/\s+/g, "_"))
    .pipe(trackEnum)
    .catch("other"),
  warmth: z.coerce.number().int().min(1).max(3).catch(1),
  how_met: optText(300),
});
export const importBody = z.object({ rows: z.array(z.unknown()).min(1, "No rows to import").max(500, "Import at most 500 rows at a time") });
