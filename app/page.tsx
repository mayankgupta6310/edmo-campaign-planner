"use client";
import { useState } from "react";
import { registrations } from "../lib/recommend";
import Assets from "./Assets";

type Option = { id: string; channel: string; reason: string; audience: string; budget: number; cpr: number; selected: boolean };
type Brief = { id: string; title: string; registrationGoal: number; paidBudget: number; planApprovedAt: string | null; options: Option[] };
const FIELDS = [["eventType", "Event type", "text"], ["program", "Program", "text"], ["title", "Title", "text"],
  ["startsAt", "Date and time", "datetime-local"], ["audience", "Audience", "text"],
  ["registrationGoal", "Registration goal", "number"], ["paidBudget", "Paid budget (USD)", "number"]];

const NAMES: Record<string, string> = { meta: "Meta", linkedin: "LinkedIn", google_search: "Google Search", retargeting: "Retargeting", email: "Email", organic: "Organic social" };

export default function Home() {
  const [brief, setBrief] = useState<Brief | null>(null);
  const [message, setMessage] = useState("Choose a role above to start the demo.");

  const [role, setRole] = useState("");

  async function call(url: string, method: string, body?: unknown) {
    const res = await fetch(url, { method, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({ error: "Server error" }));
    setMessage(res.ok ? "" : data.error);
    return res.ok ? data : undefined;
  }
  async function login(role: string) {
    setBrief(null);
    setRole("");
    if (!(await call("/api/login", "POST", { role }))) return;
    setRole(role);
    setBrief((await call("/api/plan", "GET")) ?? null);
  }
  const change = (id: string, patch: Partial<Option>) =>
    setBrief((b) => b && { ...b, planApprovedAt: null, options: b.options.map((o) => (o.id === id ? { ...o, ...patch } : o)) });
  const picks = brief?.options.filter((o) => o.selected) ?? [];

  const total = picks.reduce((n, o) => n + registrations(o.budget, o.cpr), 0);
  const spend = picks.reduce((n, o) => n + o.budget, 0);

  return (
    <main>
      <h1>Connected University Campaign Planner</h1>
      <button onClick={() => login("MARKETING")}>Marketing user</button>{" "}
      <button onClick={() => login("ADVISOR")}>Admissions advisor</button>
      <p role="status">{message}</p>
      {role === "MARKETING" && <>
      <h2>Event brief</h2>
      <form className="brief" onSubmit={async (e) => {
        e.preventDefault();
        const data = await call("/api/plan", "POST", Object.fromEntries(new FormData(e.currentTarget)));
        if (data) setBrief(data);
      }}>
        {FIELDS.map(([name, label, type]) => (
          <p key={name}><label>{label}<br /><input name={name} type={type} required /></label></p>
        ))}
        <button className="primary">Get recommendations</button>
      </form>
      {brief && (
        <section>
          <h2>{brief.title}</h2>
          {brief.options.map((o) => (
            <div className="row" key={o.id}>
              <div>
                <label><input type="checkbox" checked={o.selected} onChange={(e) => change(o.id, { selected: e.target.checked })} /> {NAMES[o.channel] ?? o.channel}</label>
                <small>{o.audience}. {o.reason}.</small>
              </div>
              <div>
                <input type="number" aria-label={`${NAMES[o.channel]} budget in USD`} value={o.budget} onChange={(e) => change(o.id, { budget: Number(e.target.value) })} />
                <small>≈ {registrations(o.budget, o.cpr)} registrations</small>
              </div>
            </div>
          ))}
          <div className="total">
            <b>{total} of {brief.registrationGoal} registrations</b>
            <progress value={total} max={brief.registrationGoal} aria-label="Progress to registration goal" />
            <span className="note">${spend} of ${brief.paidBudget} budget{spend > brief.paidBudget ? " (over budget)" : ""}</span>
            <button className="primary" onClick={async () => {
              const data = await call("/api/plan", "PUT", { briefId: brief.id, picks: picks.map(({ id, budget }) => ({ id, budget })) });
              if (data) setBrief(data);
            }}>Approve plan</button>
            <p role="status">{message}</p>
          </div>
          {brief.planApprovedAt && <><p>Plan approved.</p><Assets briefId={brief.id} /></>}
        </section>
      )}
      </>}
    </main>
  );
}
