import type { Configuration } from "@configurable-map/shared";
import { NON_SYMBOLOGY_FIELDS } from "../dataset";

export type DatasetField = { name: string; type: string };
export type ValueRange = { min: number; max: number };

const NUMERIC_TYPES = new Set(["small-integer", "integer", "single", "double", "long", "big-integer"]);

/** Colour and size ramps only work on numeric fields. */
export const symbologyFields = (fields: DatasetField[]) =>
  fields.filter((field) => NUMERIC_TYPES.has(field.type) && !NON_SYMBOLOGY_FIELDS.has(field.name));

/**
 * The dataset is hosted elsewhere, so a field can disappear after a configuration is saved.
 * Drops what no longer exists and reports it, so the rest still works.
 */
export function matchToDataset(config: Configuration, fieldNames: string[]) {
  const known = new Set(fieldNames);
  const { color, size } = config.symbolConfig;
  const columns = config.tableConfig.columns.filter((name) => known.has(name));
  const used = [color?.field, size?.field, ...config.tableConfig.columns];
  const missing = [...new Set(used.filter((name) => name !== undefined && !known.has(name)))] as string[];

  const matched: Configuration = {
    symbolConfig: {
      ...(color && known.has(color.field) && { color }),
      ...(size && known.has(size.field) && { size }),
    },
    tableConfig: { columns: columns.length > 0 ? columns : fieldNames },
  };
  return { config: matched, missing };
}

/** Spreads stops evenly over a range, keeping each stop's colour or size. */
export function spreadStops<S extends { value: number }>(stops: S[], range: ValueRange): S[] {
  const max = range.max > range.min ? range.max : range.min + 1;
  const step = (max - range.min) / (stops.length - 1);
  return stops.map((stop, index) => ({
    ...stop,
    value: Number((range.min + step * index).toPrecision(6)),
  }));
}

/** Returns a new array with the item at `index` moved by `offset`, or the same array if it can't move. */
export function moveItem<T>(items: T[], index: number, offset: number): T[] {
  const target = index + offset;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  next.splice(target, 0, ...next.splice(index, 1));
  return next;
}
