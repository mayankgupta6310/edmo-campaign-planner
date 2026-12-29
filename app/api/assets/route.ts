import { checkAsset, type Content } from "../../../lib/checks";
import { db } from "../../../lib/db";
import { templateGenerator } from "../../../lib/generator";
import { guard } from "../../../lib/session";

const bad = (error: string) => Response.json({ error }, { status: 400 });
const load = (briefId: string) => db.brief.findUnique({
  where: { id: briefId }, include: { options: { where: { selected: true } }, assets: { orderBy: { id: "asc" } }, launch: true },
});

async function state(briefId: string) {
  const brief = await load(briefId);
  const channels = brief?.options.map((o) => o.channel) ?? [];
  const logs = await db.auditLog.findMany({ where: { targetId: { in: [briefId, ...(brief?.assets.map((a) => a.id) ?? [])] } }, include: { user: true }, orderBy: { at: "desc" } });
  return Response.json({
    assets: brief?.assets.filter((a) => a.type !== "AD_COPY" || channels.includes(a.channel)) ?? [],
    live: brief?.launch ? channels : null,
    logs: logs.map((l) => ({ id: l.id, at: l.at, user: l.user.email, action: l.action })),
  });
}

export async function GET(req: Request) {
  const { denied } = guard(req);
  return denied ?? state(new URL(req.url).searchParams.get("briefId") ?? "");
}

// Generate any missing drafts for the approved plan.
export async function POST(req: Request) {
  const { session, denied } = guard(req);
  if (denied) return denied;
  const brief = await load(String((await req.json()).briefId));
  if (!brief?.planApprovedAt || brief.launch) return bad("Approve the plan first (launched plans are locked)");
  const wanted = [
    ...brief.options.map((o) => ({ type: "AD_COPY" as const, channel: o.channel })),
    { type: "LANDING_PAGE" as const, channel: "" }, { type: "FORM" as const, channel: "" },
  ].filter((w) => !brief.assets.some((a) => a.type === w.type && a.channel === w.channel));
  for (const w of wanted) {
    const content = await templateGenerator.generate({ ...w, brief });
    const asset = await db.asset.create({ data: { briefId: brief.id, ...w, content } });
    await db.auditLog.create({ data: { userId: session.userId, action: "GENERATE", targetId: asset.id } });
  }
  return state(brief.id);
}

export async function PATCH(req: Request) {
  const { session, denied } = guard(req);
  if (denied) return denied;
  const { id, action, content } = await req.json();
  const asset = await db.asset.findUnique({ where: { id: String(id) }, include: { brief: { include: { launch: true } } } });
  if (!asset || asset.brief.launch || !asset.brief.planApprovedAt) return bad("Asset cannot be changed");
  const current = asset.content as unknown as Content;
  let next = current;
  let status: "DRAFT" | "APPROVED" = "DRAFT";
  if (action === "approve") {
    const errors = checkAsset(current);
    if (errors.length) return bad(errors.join("; "));
    status = "APPROVED";
  } else if (action === "regenerate") {
    next = await templateGenerator.generate({ type: asset.type, channel: asset.channel, brief: asset.brief, previous: current });
  } else if (action === "edit") {
    const s = (v: unknown) => String(v ?? "");
    if (current.type === "AD_COPY") next = { ...current, copy: { headline: s(content?.copy?.headline), description: s(content?.copy?.description) } };
    else if (current.type === "LANDING_PAGE") next = { type: current.type, headline: s(content?.headline), body: s(content?.body) };
    else {
      if (!Array.isArray(content?.fields)) return bad("Invalid form");
      next = { type: "FORM", fields: content.fields.map((f: any) => ({ name: s(f?.name), type: s(f?.type), required: f?.required === true })) };
    }
  } else return bad("Unknown action");
  const name = action === "approve" ? "APPROVE_ASSET" : String(action).toUpperCase();
  await db.$transaction([
    db.asset.update({ where: { id: asset.id }, data: { content: next, status } }),
    db.auditLog.create({ data: { userId: session.userId, action: name, targetId: asset.id } }),
  ]);
  return state(asset.briefId);
}
