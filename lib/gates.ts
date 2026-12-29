import { checkAsset, type Content } from "./checks";

export type GateAsset = { content: Content; status: "DRAFT" | "APPROVED" };

export function approve(asset: GateAsset): GateAsset {
  const errors = checkAsset(asset.content);
  if (errors.length) throw new Error(errors.join("; "));
  return { ...asset, status: "APPROVED" };
}

// Any edit or regeneration sends the asset back to draft.
export function edit(asset: GateAsset, content: Content): GateAsset {
  return { content, status: "DRAFT" };
}

export function launchBlockers(planApproved: boolean, channels: string[], assets: GateAsset[]): string[] {
  const blockers: string[] = [];
  if (!planApproved || !channels.length) blockers.push("plan is not approved");
  for (const channel of channels) {
    if (!assets.some((a) => a.content.type === "AD_COPY" && a.content.channel === channel))
      blockers.push(`missing ad copy for ${channel}`);
  }
  for (const type of ["LANDING_PAGE", "FORM"] as const) {
    if (!assets.some((a) => a.content.type === type)) blockers.push(`missing ${type}`);
  }
  for (const a of assets) {
    if (a.status !== "APPROVED") blockers.push(`${a.content.type} is not approved`);
    blockers.push(...checkAsset(a.content));
  }
  return blockers;
}
