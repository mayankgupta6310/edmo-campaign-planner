import { createHmac, timingSafeEqual } from "node:crypto";

export type Session = { userId: string; role: "MARKETING" | "ADVISOR" };

const mac = (data: string, secret: string) => createHmac("sha256", secret).update(data).digest("base64url");

export function sign(session: Session, secret: string): string {
  const data = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${data}.${mac(data, secret)}`;
}

export function verify(token: string | undefined, secret: string): Session | null {
  const [data, signature] = token?.split(".") ?? [];
  if (!data || !signature || !secret) return null;
  const given = Buffer.from(signature);
  const expected = Buffer.from(mac(data, secret));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return JSON.parse(Buffer.from(data, "base64url").toString());
}

// Returns the HTTP status a planner API route should answer with.
export function plannerStatus(session: Session | null): 200 | 401 | 403 {
  if (!session) return 401;
  return session.role === "MARKETING" ? 200 : 403;
}
