import { describe, expect, it, vi } from "vitest";
vi.mock("../lib/db", () => ({ db: {} }));
import { GET, POST, PUT } from "../app/api/plan/route";
import { sign } from "../lib/auth";
import { recommend } from "../lib/recommend";

process.env.SESSION_SECRET = "test";
const advisor = { cookie: `session=${sign({ userId: "2", role: "ADVISOR" }, "test")}` };

describe("plan API", () => {
  it("returns 403 to an advisor on every method", async () => {
    for (const handler of [GET, POST, PUT])
      expect((await handler(new Request("http://x", { headers: advisor }))).status).toBe(403);
  });
  it("returns 401 without a session", async () => expect((await GET(new Request("http://x"))).status).toBe(401));
  it("recommends 6 options within budget", () => {
    const options = recommend(4000, "Professionals");
    expect(options).toHaveLength(6);
    expect(options.reduce((n, o) => n + o.budget, 0)).toBeLessThanOrEqual(4000);
  });
});
