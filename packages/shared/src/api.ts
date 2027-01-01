import { z } from "zod";
import { configurationSchema } from "./configuration";

export const userSchema = z.object({ id: z.string(), name: z.string() });

export const visibilitySchema = z.enum(["private", "published"]);

/** What the picker needs. The config body is fetched only when one is opened. */
export const configurationSummarySchema = z.object({
  id: z.string(),
  datasetId: z.string(),
  name: z.string(),
  /** null for the predefined configuration, which belongs to the system. */
  owner: userSchema.nullable(),
  isDefault: z.boolean(),
  visibility: visibilitySchema,
  createdAt: z.string(),
  publishedAt: z.string().nullable(),
});

export const savedConfigurationSchema = configurationSummarySchema.extend({
  schemaVersion: z.number().int(),
  config: configurationSchema,
});

/** Strict, so a client that tries to send an owner or visibility is rejected. */
export const createConfigurationSchema = z.strictObject({
  name: z.string().trim().min(1, "Enter a name").max(80, "Use 80 characters or fewer"),
  config: configurationSchema,
});

export const errorSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});

export type User = z.infer<typeof userSchema>;
export type ConfigurationSummary = z.infer<typeof configurationSummarySchema>;
export type SavedConfiguration = z.infer<typeof savedConfigurationSchema>;
export type CreateConfiguration = z.infer<typeof createConfigurationSchema>;
export type ApiErrorBody = z.infer<typeof errorSchema>;
