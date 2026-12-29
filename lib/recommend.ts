// cpr = assumed cost (USD) per registration. These are planning assumptions, not benchmarks.
export const CHANNELS = [
  { channel: "meta", cpr: 40, share: 0.3, reason: "Broad reach with interest targeting" },
  { channel: "linkedin", cpr: 90, share: 0.25, reason: "Targets working professionals by job title" },
  { channel: "google_search", cpr: 60, share: 0.25, reason: "Reaches people already searching for programs" },
  { channel: "retargeting", cpr: 30, share: 0.1, reason: "Brings back earlier site visitors" },
  { channel: "email", cpr: 10, share: 0.05, reason: "Low-cost send to opted-in prospects" },
  { channel: "organic", cpr: 25, share: 0.05, reason: "Social posts; budget covers content production" },
];

export const recommend = (paidBudget: number, audience: string) =>
  CHANNELS.map(({ share, ...c }) => ({ ...c, audience, budget: Math.floor(paidBudget * share) }));

export const registrations = (budget: number, cpr: number) => Math.floor(budget / cpr);
