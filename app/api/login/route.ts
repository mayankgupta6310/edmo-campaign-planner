import { sign } from "../../../lib/auth";
import { db } from "../../../lib/db";

// Demo login: two seeded users, no passwords.
export async function POST(req: Request) {
  const { role } = await req.json();
  if (role !== "MARKETING" && role !== "ADVISOR") return Response.json({ error: "Bad role" }, { status: 400 });
  const secret = process.env.SESSION_SECRET;
  if (!secret) return Response.json({ error: "SESSION_SECRET missing" }, { status: 500 });
  const email = `${role.toLowerCase()}@example.edu`;
  const user = await db.user.upsert({ where: { email }, update: {}, create: { email, role } });
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return Response.json({ email }, {
    headers: { "Set-Cookie": `session=${sign({ userId: user.id, role }, secret)}; HttpOnly; SameSite=Lax; Path=/${secure}` },
  });
}
