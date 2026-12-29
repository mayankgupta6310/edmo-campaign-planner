import { describe, expect, it } from "vitest";
import { plannerStatus, sign, verify } from "../lib/auth";
import { checkAsset, type Content } from "../lib/checks";
import { approve, edit, launchBlockers, type GateAsset } from "../lib/gates";

const ad = (headline: string, description = "Join our webinar"): Content =>
  ({ type: "AD_COPY", channel: "google_search", copy: { headline, description } });
const page: Content = { type: "LANDING_PAGE", headline: "Online MBA", body: "Meet the faculty." };
const form: Content = { type: "FORM", fields: [{ name: "email_consent", type: "checkbox", required: true }] };
const ready = [ad("MBA webinar"), page, form].map((content): GateAsset => ({ content, status: "APPROVED" }));

describe("checks", () => {
  it("allows 30 headline characters and blocks 31", () => {
    expect(checkAsset(ad("a".repeat(30)))).toEqual([]);
    expect(checkAsset(ad("a".repeat(31)))).toHaveLength(1);
  });
  it("blocks a description over 90", () => expect(checkAsset(ad("MBA", "a".repeat(91)))).toHaveLength(1));
  it("blocks promises", () => expect(() => approve({ content: ad("Guaranteed admission"), status: "DRAFT" })).toThrow());
  it("requires email consent", () => expect(checkAsset({ type: "FORM", fields: [] })).toHaveLength(1));
});

describe("gates", () => {
  it("passes a complete approved set", () => expect(launchBlockers(true, ["google_search"], ready)).toEqual([]));
  it("blocks launch without plan approval", () => expect(launchBlockers(false, ["google_search"], ready)).not.toEqual([]));
  it("blocks launch after an edit", () => {
    const changed = [edit(ready[0], ad("New headline")), ...ready.slice(1)];
    expect(launchBlockers(true, ["google_search"], changed)).toContain("AD_COPY is not approved");
  });
  it("blocks launch with a missing channel", () => expect(launchBlockers(true, ["google_search", "meta"], ready)).toContain("missing ad copy for meta"));
});

describe("roles", () => {
  it("allows marketing only", () => {
    expect(plannerStatus({ userId: "1", role: "MARKETING" })).toBe(200);
    expect(plannerStatus({ userId: "2", role: "ADVISOR" })).toBe(403);
    expect(plannerStatus(null)).toBe(401);
  });
  it("rejects a tampered cookie", () => {
    const token = sign({ userId: "2", role: "ADVISOR" }, "s");
    const forged = sign({ userId: "2", role: "MARKETING" }, "wrong").split(".")[0] + "." + token.split(".")[1];
    expect(verify(forged, "s")).toBeNull();
    expect(verify(token, "s")?.role).toBe("ADVISOR");
  });
});
