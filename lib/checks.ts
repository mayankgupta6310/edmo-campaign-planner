export type AdCopy = { headline: string; description: string };
export type FormField = { name: string; type: string; required: boolean };
export type Content =
  | { type: "AD_COPY"; channel: string; copy: AdCopy }
  | { type: "LANDING_PAGE"; headline: string; body: string }
  | { type: "FORM"; fields: FormField[] };

const LIMITS: Record<string, Partial<AdCopy> | Record<keyof AdCopy, number>> = {
  google_search: { headline: 30, description: 90 },
};

// Heuristic phrase list: catches common promises, not every possible wording.
const PROMISES = [
  /\bguarantee(d|s)?\b/i,
  /\b(you will|you'll|you are going to) (be |get )?(admitted|accepted|hired|promoted|earn|land|get in)/i,
  /\b(assured|certain) (admission|acceptance|placement|job|salary)/i,
  /\b100% (admission|acceptance|placement)/i,
];

export function checkAsset(asset: Content): string[] {
  const errors: string[] = [];
  let text: string[] = [];

  if (asset.type === "AD_COPY") {
    const limits = (LIMITS[asset.channel] ?? {}) as Partial<Record<keyof AdCopy, number>>;
    for (const key of ["headline", "description"] as const) {
      const max = limits[key];
      const length = [...asset.copy[key]].length;
      if (!asset.copy[key].trim()) errors.push(`${key} is empty`);
      if (max && length > max) errors.push(`${key} is ${length}/${max} characters`);
    }
    text = [asset.copy.headline, asset.copy.description];
  } else if (asset.type === "LANDING_PAGE") {
    text = [asset.headline, asset.body];
  } else {
    const consent = asset.fields.some((f) => f.name === "email_consent" && f.type === "checkbox" && f.required);
    if (!consent) errors.push("form needs a required email_consent checkbox");
    text = asset.fields.map((f) => f.name);
  }

  if (text.some((t) => PROMISES.some((p) => p.test(t)))) errors.push("text promises admission or outcomes");
  return errors;
}
