import { describe, expect, it } from "vitest";
import type { Configuration } from "@configurable-map/shared";
import { matchToDataset, moveItem, spreadStops, symbologyFields } from "./fields";

const CONFIG: Configuration = {
  symbolConfig: {
    color: {
      field: "Gone",
      stops: [
        { value: 0, color: "#ffffff" },
        { value: 1, color: "#000000" },
      ],
    },
    size: {
      field: "Height",
      stops: [
        { value: 0, size: 2 },
        { value: 1, size: 9 },
      ],
    },
  },
  tableConfig: { columns: ["Height", "Gone", "Status"] },
};

describe("matchToDataset", () => {
  it("leaves a fully supported configuration unchanged", () => {
    expect(matchToDataset(CONFIG, ["Gone", "Status", "Height"])).toEqual({ config: CONFIG, missing: [] });
  });

  it("drops missing fields, keeps column order and reports each once", () => {
    const { config, missing } = matchToDataset(CONFIG, ["Status", "Height"]);
    expect(config.symbolConfig.color).toBeUndefined();
    expect(config.symbolConfig.size).toEqual(CONFIG.symbolConfig.size);
    expect(config.tableConfig.columns).toEqual(["Height", "Status"]);
    expect(missing).toEqual(["Gone"]);
  });

  it("shows every column rather than none", () => {
    expect(matchToDataset(CONFIG, ["Other"]).config.tableConfig.columns).toEqual(["Other"]);
  });
});

it("offers only meaningful numeric fields for symbology", () => {
  const fields = [
    { name: "Height", type: "integer" },
    { name: "LAI", type: "double" },
    { name: "Tree_ID", type: "integer" },
    { name: "Status", type: "string" },
  ];
  expect(symbologyFields(fields).map((field) => field.name)).toEqual(["Height", "LAI"]);
});

describe("spreadStops", () => {
  const stops = [
    { value: 1, size: 5 },
    { value: 2, size: 10 },
    { value: 3, size: 20 },
  ];
  it("covers the range and keeps the sizes", () => {
    expect(spreadStops(stops, { min: 0, max: 100 })).toEqual([
      { value: 0, size: 5 },
      { value: 50, size: 10 },
      { value: 100, size: 20 },
    ]);
  });
  it("still ascends when every value is the same", () => {
    const values = spreadStops(stops, { min: 7, max: 7 }).map((stop) => stop.value);
    expect(values).toEqual([7, 7.5, 8]);
  });
});

it("moves items and ignores moves past either end", () => {
  expect(moveItem(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
  expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"]);
  expect(moveItem(["a", "b"], 1, 1)).toEqual(["a", "b"]);
});
