import type { Content } from "./checks";

export type Info = { program: string; title: string; audience: string; startsAt: Date };
export type Request_ = { type: Content["type"]; channel: string; brief: Info; previous?: Content };
export interface TextGenerator { generate(req: Request_): Promise<Content> }

const cut = (s: string, max: number) => [...s].slice(0, max).join("").trim();

export const templateGenerator: TextGenerator = {
  async generate({ type, channel, brief, previous }) {
    const { program, title, audience, startsAt } = brief;
    const date = startsAt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    if (type === "FORM")
      return { type, fields: [
        { name: "full_name", type: "text", required: true },
        { name: "email", type: "email", required: true },
        { name: "email_consent", type: "checkbox", required: true },
      ] };
    const headlines = [`${program}: ${date}`, `Explore the ${program}`, `Join our ${program} event`];
    const bodies = [`Join us on ${date}. Meet faculty and ask your questions.`, `Learn about the ${program}. Save your spot for ${date}.`, `A session for ${audience}. Register today.`];
    const old = previous && previous.type !== "FORM" ? (previous.type === "AD_COPY" ? previous.copy.description : previous.body) : "";
    const max = channel === "google_search" ? { headline: 30, description: 90 } : { headline: 200, description: 500 };
    const options = bodies.map((b, i) => ({ headline: cut(headlines[i], max.headline), body: cut(b, max.description) }));
    const next = options[(options.findIndex((o) => o.body === old) + 1) % options.length];
    return type === "AD_COPY"
      ? { type, channel, copy: { headline: next.headline, description: next.body } }
      : { type, headline: title, body: next.body };
  },
};
