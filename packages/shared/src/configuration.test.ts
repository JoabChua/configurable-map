import { describe, expect, it } from "vitest";
import { configurationSchema } from "./configuration";

const color = (values: number[]) => ({
  symbolConfig: { color: { field: "Height", stops: values.map((value) => ({ value, color: "#00ff00" })) } },
  tableConfig: { columns: ["Height"] },
});
const size = (values: number[]) => ({
  symbolConfig: { size: { field: "Height", stops: values.map((value) => ({ value, size: 5 })) } },
  tableConfig: { columns: ["Height"] },
});
const columns = (names: string[]) => ({ symbolConfig: {}, tableConfig: { columns: names } });
const ok = (input: unknown) => configurationSchema.safeParse(input).success;

describe("configurationSchema", () => {
  it("accepts colour only, size only, or neither", () => {
    expect(ok(color([0, 10]))).toBe(true);
    expect(ok(size([0, 10]))).toBe(true);
    expect(ok(columns(["Height"]))).toBe(true);
  });

  it("applies the ArcGIS stop limits", () => {
    expect(ok(color([1]))).toBe(false);
    expect(ok(color([1, 2, 3, 4, 5, 6, 7, 8]))).toBe(true);
    expect(ok(color([1, 2, 3, 4, 5, 6, 7, 8, 9]))).toBe(false);
    expect(ok(size([1, 2, 3, 4, 5, 6]))).toBe(true);
    expect(ok(size([1, 2, 3, 4, 5, 6, 7]))).toBe(false);
  });

  it("requires stops in ascending order", () => {
    expect(ok(color([10, 0]))).toBe(false);
    expect(ok(size([5, 5]))).toBe(false);
  });

  it("requires at least one column and no duplicates", () => {
    expect(ok(columns([]))).toBe(false);
    expect(ok(columns(["Height", "Height"]))).toBe(false);
  });

  it("rejects unknown keys", () => {
    expect(ok({ ...columns(["Height"]), extra: true })).toBe(false);
  });
});
