import { describe, expect, it, vi } from "vitest";
const brief = { id: "b", planApprovedAt: new Date(), launch: null, options: [{ channel: "meta" }],
  assets: [{ type: "AD_COPY", channel: "meta", status: "DRAFT", content: { type: "AD_COPY", channel: "meta", copy: { headline: "Hi", description: "Join us" } } }] };
vi.mock("../lib/db", () => ({ db: { brief: { findUnique: async () => brief } } }));
import * as assets from "../app/api/assets/route";
import { POST as launch } from "../app/api/launch/route";
import { sign } from "../lib/auth";
import { checkAsset } from "../lib/checks";
import { templateGenerator } from "../lib/generator";

process.env.SESSION_SECRET = "test";
const request = (role: "MARKETING" | "ADVISOR", body?: unknown) => new Request("http://x", {
  method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined,
  headers: { cookie: `session=${sign({ userId: "1", role }, "test")}` },
});

describe("assets and launch", () => {
  it("blocks an advisor", async () => {
    for (const handler of [assets.GET, assets.POST, assets.PATCH, launch])
      expect((await handler(request("ADVISOR", { briefId: "b" }))).status).toBe(403);
  });
  it("refuses to launch drafts", async () => {
    const res = await launch(request("MARKETING", { briefId: "b", confirm: true }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("not approved");
  });
  it("needs confirmation", async () => expect((await launch(request("MARKETING", { briefId: "b" }))).status).toBe(400));
  it("keeps Google drafts within limits", async () => {
    const info = { program: "Master of Science in Applied Data Analytics", title: "Info session", audience: "Working professionals", startsAt: new Date("2027-01-14") };
    expect(checkAsset(await templateGenerator.generate({ type: "AD_COPY", channel: "google_search", brief: info }))).toEqual([]);
  });
});
