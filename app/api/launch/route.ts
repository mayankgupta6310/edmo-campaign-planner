import type { Content } from "../../../lib/checks";
import { db } from "../../../lib/db";
import { launchBlockers } from "../../../lib/gates";
import { guard } from "../../../lib/session";

const bad = (error: string) => Response.json({ error }, { status: 400 });

export async function POST(req: Request) {
  const { session, denied } = guard(req);
  if (denied) return denied;
  const { briefId, confirm } = await req.json();
  if (confirm !== true) return bad("Confirmation required");
  const brief = await db.brief.findUnique({ where: { id: String(briefId) }, include: { options: { where: { selected: true } }, assets: true, launch: true } });
  if (!brief || brief.launch) return bad("Brief missing or already launched");
  const channels = brief.options.map((o) => o.channel);
  const assets = brief.assets
    .filter((a) => a.type !== "AD_COPY" || channels.includes(a.channel))
    .map((a) => ({ content: a.content as unknown as Content, status: a.status }));
  const blockers = launchBlockers(!!brief.planApprovedAt, channels, assets);
  if (blockers.length) return bad(blockers.join("; "));
  // Launch.briefId is unique, so a second concurrent launch fails in the database.
  await db.$transaction([
    db.launch.create({ data: { briefId: brief.id } }),
    db.auditLog.create({ data: { userId: session.userId, action: "LAUNCH", targetId: brief.id } }),
  ]);
  return Response.json({ live: channels });
}
