import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Configuration, ConfigurationSummary, SavedConfiguration } from "@configurable-map/shared";
import { buildApp } from "../src/app";
import { openDatabase } from "../src/db/database";

const LIST = "/api/datasets/landscape-trees/configurations";
const CONFIG: Configuration = {
  symbolConfig: {
    color: {
      field: "Height",
      stops: [
        { value: 0, color: "#ffffff" },
        { value: 100, color: "#ff0000" },
      ],
    },
  },
  tableConfig: { columns: ["Height", "Cmn_Name"] },
};

let app: Awaited<ReturnType<typeof buildApp>>;
beforeEach(async () => {
  app = await buildApp(openDatabase(":memory:"));
});
afterEach(() => app.close());

const as = (user: string) => ({
  get: (url: string) => app.inject({ method: "GET", url, headers: { "x-user-id": user } }),
  post: (url: string, payload?: object) =>
    app.inject({ method: "POST", url, payload, headers: { "x-user-id": user } }),
});
const save = async (user: string, name = "By height") =>
  (await as(user).post(LIST, { name, config: CONFIG })).json<SavedConfiguration>();
const names = async (user: string) =>
  (await as(user).get(LIST)).json<ConfigurationSummary[]>().map((item) => item.name);

describe("identity", () => {
  it("rejects missing and unknown users", async () => {
    expect((await app.inject({ url: LIST })).statusCode).toBe(401);
    expect((await as("mallory").get(LIST)).statusCode).toBe(401);
  });
});

describe("default configuration", () => {
  it("is available to every user and cannot be published by them", async () => {
    const response = await as("ben").get(`${LIST}/default`);
    expect(response.statusCode).toBe(200);
    const body = response.json<SavedConfiguration>();
    expect(body).toMatchObject({ isDefault: true, owner: null });
    expect((await as("ben").post(`/api/configurations/${body.id}/publish`)).statusCode).toBe(403);
  });

  it("returns 404 for an unknown dataset", async () => {
    expect((await as("ben").get("/api/datasets/nope/configurations/default")).statusCode).toBe(404);
  });
});

describe("custom configurations", () => {
  it("saves privately and reopens with the same content", async () => {
    const created = await as("alice").post(LIST, { name: "  By height ", config: CONFIG });
    expect(created.statusCode).toBe(201);
    const { id } = created.json<SavedConfiguration>();
    expect(created.headers.location).toBe(`/api/configurations/${id}`);

    const reopened = (await as("alice").get(`/api/configurations/${id}`)).json<SavedConfiguration>();
    expect(reopened).toMatchObject({
      name: "By height",
      visibility: "private",
      publishedAt: null,
      owner: { id: "alice" },
      config: CONFIG,
    });
  });

  it("rejects an invalid config and says where the problem is", async () => {
    const config = structuredClone(CONFIG);
    config.symbolConfig.color!.stops.reverse();
    const response = await as("alice").post(LIST, { name: "Bad", config });
    expect(response.statusCode).toBe(400);
    expect(response.json().details[0].path).toContain("symbolConfig/color/stops");
  });

  it("does not let the client choose the owner", async () => {
    const response = await as("alice").post(LIST, { name: "X", config: CONFIG, ownerId: "ben" });
    expect(response.statusCode).toBe(400);
  });

  it("rejects a duplicate name for one owner but allows it across owners", async () => {
    await save("alice");
    expect((await as("alice").post(LIST, { name: "BY HEIGHT", config: CONFIG })).statusCode).toBe(409);
    expect((await as("ben").post(LIST, { name: "By height", config: CONFIG })).statusCode).toBe(201);
  });
});

describe("sharing", () => {
  it("hides a configuration from others until it is published", async () => {
    const { id } = await save("alice");
    expect(await names("ben")).not.toContain("By height");
    expect((await as("ben").get(`/api/configurations/${id}`)).statusCode).toBe(404);

    expect((await as("alice").post(`/api/configurations/${id}/publish`)).statusCode).toBe(200);
    expect(await names("ben")).toContain("By height");
    expect((await as("ben").get(`/api/configurations/${id}`)).json<SavedConfiguration>().config).toEqual(CONFIG);
  });

  it("only lets the owner publish", async () => {
    const { id } = await save("alice");
    expect((await as("ben").post(`/api/configurations/${id}/publish`)).statusCode).toBe(404);
    await as("alice").post(`/api/configurations/${id}/publish`);
    expect((await as("ben").post(`/api/configurations/${id}/publish`)).statusCode).toBe(403);
  });

  it("keeps the first publish date when repeated", async () => {
    const { id } = await save("alice");
    const first = (await as("alice").post(`/api/configurations/${id}/publish`)).json<SavedConfiguration>();
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = (await as("alice").post(`/api/configurations/${id}/publish`)).json<SavedConfiguration>();
    expect(second.publishedAt).toBe(first.publishedAt);
  });
});

it("serves an OpenAPI document covering every route", async () => {
  const paths = Object.keys((await app.inject({ url: "/api/docs/json" })).json().paths);
  expect(paths).toHaveLength(5);
});
