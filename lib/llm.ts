import type { Content } from "./checks";
import { templateGenerator, type TextGenerator } from "./generator";

const DEFAULT_URL = "https://generativelanguage.googleapis.com/v1beta/openai";

// Uses any OpenAI-compatible chat endpoint. Falls back to the template if the call fails.
export function llmGenerator(key: string, model: string, baseUrl = DEFAULT_URL, send: typeof fetch = fetch): TextGenerator {
  return {
    async generate(req) {
      if (req.type === "FORM") return templateGenerator.generate(req);
      const { program, title, audience, startsAt } = req.brief;
      const limits = req.channel === "google_search" ? "headline at most 30 characters, body at most 90 characters. " : "";
      const prompt = `Write ${req.type === "AD_COPY" ? `an ad for ${req.channel}` : "a landing page"} for a university event.
Program: ${program}. Title: ${title}. Audience: ${audience}. Date: ${startsAt.toISOString().slice(0, 10)}.
${limits}Never promise admission, jobs, salary or any outcome. Invent no facts.
${req.previous ? `Write something different from: ${JSON.stringify(req.previous)}` : ""}
Reply with JSON only: {"headline": "...", "body": "..."}`;
      try {
        const res = await send(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }] }),
          signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) throw new Error(`LLM returned ${res.status}`);
        const text: string = (await res.json()).choices[0].message.content;
        const { headline, body } = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
        if (typeof headline !== "string" || typeof body !== "string") throw new Error("Bad LLM output");
        const content: Content = req.type === "AD_COPY"
          ? { type: "AD_COPY", channel: req.channel, copy: { headline, description: body } }
          : { type: "LANDING_PAGE", headline, body };
        return { ...content, source: "ai" };
      } catch (error) {
        console.error("LLM failed, using template:", (error as Error).message);
        return templateGenerator.generate(req);
      }
    },
  };
}

export function getGenerator(): TextGenerator {
  const { LLM_API_KEY, LLM_MODEL, LLM_BASE_URL } = process.env;
  return LLM_API_KEY && LLM_MODEL ? llmGenerator(LLM_API_KEY, LLM_MODEL, LLM_BASE_URL || undefined) : templateGenerator;
}
