import { z } from "zod";

/**
 * The display configuration. This is the starter app's `Configuration` type
 * expressed as a runtime schema, so the editor and the API enforce one set of rules.
 *
 * The stop limits come from the ArcGIS SDK: colour ramps take 2-8 stops, size
 * ramps take 2-6, and both must be listed in ascending order of value.
 *
 * EXTENDING: to style by category (e.g. Condition), turn `color` into a
 * discriminated union such as { type: "ramp", ... } | { type: "unique", values: [...] }.
 * Bump CONFIG_SCHEMA_VERSION so stored rows can be migrated when they are read.
 */
export const CONFIG_SCHEMA_VERSION = 1;

export const COLOR_STOP_LIMITS = { min: 2, max: 8 } as const;
export const SIZE_STOP_LIMITS = { min: 2, max: 6 } as const;

const fieldName = z.string().min(1, "Choose a field").max(128);

const isAscending = (stops: { value: number }[]) => {
  for (let i = 1; i < stops.length; i++) {
    if (stops[i].value <= stops[i - 1].value) return false;
  }
  return true;
};
const ASCENDING_MESSAGE = "Stop values must increase from first to last";

export const colorStopSchema = z.strictObject({
  value: z.number("Enter a number"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour such as #2b8a3e"),
});

export const sizeStopSchema = z.strictObject({
  value: z.number("Enter a number"),
  size: z.number("Enter a size").min(1, "Size must be at least 1").max(100, "Size must be at most 100"),
});

export const configurationSchema = z.strictObject({
  symbolConfig: z.strictObject({
    size: z
      .strictObject({
        field: fieldName,
        stops: z
          .array(sizeStopSchema)
          .min(SIZE_STOP_LIMITS.min)
          .max(SIZE_STOP_LIMITS.max)
          .refine(isAscending, ASCENDING_MESSAGE),
      })
      .optional(),
    color: z
      .strictObject({
        field: fieldName,
        stops: z
          .array(colorStopSchema)
          .min(COLOR_STOP_LIMITS.min)
          .max(COLOR_STOP_LIMITS.max)
          .refine(isAscending, ASCENDING_MESSAGE),
      })
      .optional(),
  }),
  tableConfig: z.strictObject({
    /** Array order is column order. A field that is not listed is hidden. */
    columns: z
      .array(fieldName)
      .min(1, "Show at least one column")
      .max(200)
      .refine((columns) => new Set(columns).size === columns.length, "Columns must be unique"),
  }),
});

export type Configuration = z.infer<typeof configurationSchema>;
export type ColorStop = z.infer<typeof colorStopSchema>;
export type SizeStop = z.infer<typeof sizeStopSchema>;
