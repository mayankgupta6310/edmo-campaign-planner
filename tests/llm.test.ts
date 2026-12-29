import { describe, expect, it, vi } from "vitest";
import { checkAsset } from "../lib/checks";
import { llmGenerator } from "../lib/llm";

const req = { type: "AD_COPY" as const, channel: "google_search",
  brief: { program: "Online MBA", title: "Info session", audience: "Professionals", startsAt: new Date("2027-01-14") } };
const reply = (headline: string) => (async () =>
  Response.json({ choices: [{ message: { content: JSON.stringify({ headline, body: "Join us" }) } }] })) as typeof fetch;

describe("LLM generator", () => {
  it("runs the same checks on AI text", async () => {
    const content = await llmGenerator("k", "m", "http://x", reply("Guaranteed admission")).generate(req);
    expect(checkAsset(content)).toContain("text promises admission or outcomes");
  });
  it("falls back to the template on failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const down = (async () => new Response("", { status: 500 })) as typeof fetch;
    const content = await llmGenerator("k", "m", "http://x", down).generate(req);
    expect(checkAsset(content)).toEqual([]);
  });
});
