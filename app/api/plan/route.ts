import { db } from "../../../lib/db";
import { recommend } from "../../../lib/recommend";
import { guard } from "../../../lib/session";

const latest = () => db.brief.findFirst({ orderBy: { id: "desc" }, include: { options: true } });
const bad = (error: string) => Response.json({ error }, { status: 400 });

export async function GET(req: Request) {
  const { denied } = guard(req);
  return denied ?? Response.json(await latest());
}

export async function POST(req: Request) {
  const { denied } = guard(req);
  if (denied) return denied;
  const b = await req.json();
  const text = ["eventType", "program", "title", "audience"].map((k) => String(b[k] ?? "").trim());
  const startsAt = new Date(b.startsAt);
  const goal = Number(b.registrationGoal), budget = Number(b.paidBudget);
  if (text.some((t) => !t) || isNaN(+startsAt) || !Number.isInteger(goal) || goal < 1 || !Number.isInteger(budget) || budget < 1)
    return bad("Fill every field with a valid value");
  const [eventType, program, title, audience] = text;
  await db.brief.create({
    data: { eventType, program, title, audience, startsAt, registrationGoal: goal, paidBudget: budget,
      options: { create: recommend(budget, audience) } },
  });
  return Response.json(await latest());
}

// Approve the plan: the selected options with their edited budgets.
export async function PUT(req: Request) {
  const { session, denied } = guard(req);
  if (denied) return denied;
  const { briefId, picks } = await req.json();
  const brief = await db.brief.findUnique({ where: { id: String(briefId) }, include: { options: true, launch: true } });
  if (!brief || brief.launch) return bad("Plan cannot be changed");
  if (!Array.isArray(picks) || !picks.length) return bad("Select at least one option");
  const ids = new Set(brief.options.map((o) => o.id));
  if (picks.some((p) => !ids.has(p.id) || !Number.isInteger(p.budget) || p.budget < 1)) return bad("Invalid selection");
  if (new Set(picks.map((p) => p.id)).size !== picks.length) return bad("Duplicate option");
  if (picks.reduce((sum, p) => sum + p.budget, 0) > brief.paidBudget) return bad("Total is over the paid budget");
  await db.$transaction([
    db.campaignOption.updateMany({ where: { briefId: brief.id }, data: { selected: false } }),
    ...picks.map((p) => db.campaignOption.update({ where: { id: p.id }, data: { selected: true, budget: p.budget } })),
    db.asset.updateMany({ where: { briefId: brief.id }, data: { status: "DRAFT" } }),
    db.brief.update({ where: { id: brief.id }, data: { planApprovedAt: new Date() } }),
    db.auditLog.create({ data: { userId: session.userId, action: "APPROVE_PLAN", targetId: brief.id } }),
  ]);
  return Response.json(await latest());
}
