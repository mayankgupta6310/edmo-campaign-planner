"use client";
import { useEffect, useState } from "react";

type Asset = { id: string; type: string; channel: string; status: string; content: any };
type State = { assets: Asset[]; live: string[] | null; logs: { id: string; at: string; user: string; action: string }[] };

export default function Assets({ briefId }: { briefId: string }) {
  const [data, setData] = useState<State>({ assets: [], live: null, logs: [] });
  const [message, setMessage] = useState("");
  const [confirming, setConfirming] = useState(false);

  async function call(url: string, method = "GET", body?: unknown) {
    const res = await fetch(url, { method, body: body ? JSON.stringify(body) : undefined });
    const json = await res.json().catch(() => ({ error: "Server error" }));
    setMessage(res.ok ? "" : json.error);
    if (res.ok && json.assets) setData(json);
    return res.ok;
  }
  const reload = () => call(`/api/assets?briefId=${briefId}`);
  useEffect(() => { reload(); }, [briefId]);
  const patch = (id: string, action: string, content?: unknown) => call("/api/assets", "PATCH", { id, action, content });

  function save(a: Asset, form: HTMLFormElement) {
    const v = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const c = a.content;
    const content = a.type === "AD_COPY" ? { copy: v } : a.type === "LANDING_PAGE" ? v
      : { fields: [...c.fields.filter((f: any) => f.name !== "email_consent"),
          ...(v.consent ? [{ name: "email_consent", type: "checkbox", required: true }] : [])] };
    patch(a.id, "edit", content);
  }

  return (
    <section>
      <h2>Drafts</h2>
      <button onClick={() => call("/api/assets", "POST", { briefId })}>Generate drafts</button>
      <p role="alert">{message}</p>
      {data.assets.map((a) => (
        <form key={a.id + JSON.stringify(a.content)} onSubmit={(e) => { e.preventDefault(); save(a, e.currentTarget); }} className={`asset ${a.status}`}>
          <b>{a.type === "AD_COPY" ? `Ad copy: ${a.channel.replace("_", " ")}` : a.type === "FORM" ? "Registration form" : "Landing page"}</b> ({a.status === "APPROVED" ? "Approved" : "Draft"}){a.content.source === "ai" && " · AI draft"}
          {a.type === "FORM" ? (
            <p>Fields: {a.content.fields.map((f: any) => f.name).join(", ")}<br />
              <label><input type="checkbox" name="consent" defaultChecked={a.content.fields.some((f: any) => f.name === "email_consent")} /> Email consent field</label></p>
          ) : (
            Object.entries(a.type === "AD_COPY" ? a.content.copy : { headline: a.content.headline, body: a.content.body }).map(([k, v]) => (
              <p key={k}><label>{k}<br /><textarea name={k} defaultValue={String(v)} /></label></p>
            ))
          )}
          {!data.live && <>
            <button>Save edit</button>{" "}
            <button type="button" onClick={() => patch(a.id, "regenerate")}>Regenerate</button>{" "}
            <button type="button" onClick={() => patch(a.id, "approve")}>Approve saved version</button>
          </>}
        </form>
      ))}
      {data.live ? <p><b>Live (simulated):</b> {data.live.join(", ")}, landing page, registration form</p>
        : !confirming ? <button className="primary" onClick={() => setConfirming(true)}>Launch</button>
        : <button className="primary" onClick={async () => {
            setConfirming(false);
            if (await call("/api/launch", "POST", { briefId, confirm: true })) reload();
          }}>Confirm launch</button>}
      <h2>Audit log</h2>
      <ul>{data.logs.map((l) => <li key={l.id}>{new Date(l.at).toLocaleString()} · {l.user} · {l.action}</li>)}</ul>
    </section>
  );
}
