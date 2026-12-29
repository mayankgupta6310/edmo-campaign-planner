# EDMO 360 Campaign Planner

A marketing user turns an event brief into approved campaigns for the fictional Connected University. Launch is simulated.

**Live demo:** https://edmo-campaign-planner-six.vercel.app/

Sign in with one click as **Marketing user** (full access) or **Admissions advisor** (blocked from the planner).

## Setup

Needs Node.js 22+ and a Postgres database.

```bash
npm install
cp .env.example .env   # set DATABASE_URL and SESSION_SECRET
npm run db:push
npx prisma generate
npm run dev
```

Optional AI drafts: set `LLM_API_KEY` and `LLM_MODEL` (any OpenAI-compatible API; set `LLM_BASE_URL` for providers other than Gemini).

Tests: `npm test`

## Architecture

```
Browser (app/page.tsx, app/Assets.tsx)
   |
API routes (app/api/login, plan, assets, launch)
   |-- lib/session, lib/auth   role check on every planner route
   |-- lib/checks, lib/gates   copy checks and launch blockers
   |-- lib/recommend           channels, costs, budget split
   |-- lib/generator           TextGenerator interface + template version
   |
Prisma -> Postgres (Neon)
```

## Data model

| Table | Holds |
|---|---|
| User | email, role |
| Brief | event details, goal, paid budget, plan approval time |
| CampaignOption | channel, audience, reason, budget, cost per registration, selected |
| Asset | ad copy, landing page or form as JSON, DRAFT or APPROVED |
| Launch | one per brief |
| AuditLog | user, action, target, time |



## Product thinking

The planner covers six channels, each with a different job:

| Channel | Why it is included | Assumed cost per registration | Budget share |
|---|---|---|---|
| Meta | Broad reach | $40 | 30% |
| LinkedIn | Targets by job title, assumed costliest | $90 | 25% |
| Google Search | People already searching | $60 | 25% |
| Retargeting | Warm visitors, so assumed cheaper | $30 | 10% |
| Email | Opted-in list, send cost only | $10 | 5% |
| Organic social | Content production cost only | $25 | 5% |

These figures are my planning assumptions, not measured benchmarks. In a real product they would come from the institution's past campaign data.

The split is a starting point: the user edits budgets and sees the total against the goal before approving. AI only drafts text. A person approves each asset, and the server blocks long copy, promises of outcomes and forms without email consent.

## Key decisions

- **Rules run on the server.** The UI only shows the result.
- **Changes remove approval.** Editing or regenerating an asset returns it to draft. Re-approving the plan returns all assets to draft.
- **Launch rechecks everything**, and a unique constraint stops a second launch.
- **Checks are pure functions**, so they are easy to test.
- **Cost per registration values are planning assumptions**, not market benchmarks.
- **Email and organic carry a small production or send budget**, so the same formula applies.
- **Demo login has no passwords.** It is only suitable for this prototype.

## Known limitations

- AI drafts are optional; if the call fails, the template is used.
- Promise detection is a phrase list, so other wording can get through.
- Character limits apply to Google Search only.
- The UI shows one brief at a time.
- Route tests mock the database.

## What I would build next

1. Better LLM prompts, and telling the user when a template fallback happened.
2. Real authentication.
3. A list of past briefs.
4. Preview of the landing page and form.
5. Integration tests against a test database.

## AI tools

I used Claude to plan the project and to write the code, tests and this README. I set up the database and deployment and tried the flow in the browser.
