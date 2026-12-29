import { plannerStatus, verify } from "./auth";

export function guard(req: Request) {
  const token = req.headers.get("cookie")?.match(/(?:^|;\s*)session=([^;]+)/)?.[1];
  const session = verify(token, process.env.SESSION_SECRET ?? "");
  const status = plannerStatus(session);
  return status === 200
    ? { session: session!, denied: null }
    : { session: null, denied: Response.json({ error: "Not allowed" }, { status }) };
}
