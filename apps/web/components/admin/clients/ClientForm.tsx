"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { data } from "@/lib/data";
import { Field, btnGhost, btnPrimary, inputCls } from "@/components/admin/control/ui";
import { clientError, isHttps, type AdminClient, type ClientFields, type ClientStatus } from "@/lib/clients/shared";
import { cn } from "@/lib/cn";

const withHttps = (s: string) => {
  const t = s.trim();
  if (!t) return "";
  return /^https?:\/\//i.test(t) ? t.replace(/^http:\/\//i, "https://") : `https://${t}`;
};

/** Add or edit a client. The stats key is write-only: it is never shown again once saved. */
export function ClientForm({ client, onSaved, onCancel }: { client?: AdminClient | null; onSaved: (id: string) => void; onCancel: () => void }) {
  const [f, setF] = useState<ClientFields>({
    id: client?.id,
    name: client?.name ?? "",
    website: client?.website ?? "",
    admin_url: client?.admin_url ?? "",
    stats_url: client?.stats_url ?? "",
    stats_key: "",
    contact_name: client?.contact_name ?? "",
    contact_email: client?.contact_email ?? "",
    notes: client?.notes ?? "",
    status: client?.status ?? "active",
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof ClientFields>(k: K, v: ClientFields[K]) => setF((x) => ({ ...x, [k]: v }));

  const adminOk = isHttps(withHttps(f.admin_url));
  const ok = f.name.trim().length >= 2 && adminOk;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!ok) return;
    setBusy(true);
    setErr(null);
    try {
      const body: ClientFields = {
        ...f,
        website: withHttps(f.website),
        admin_url: withHttps(f.admin_url),
        // numbers come from the admin link's own site (same Parlé 7 code, signed request): nothing else to fill in
        stats_url: "",
        stats_key: undefined,
        clear_key: true,
      };
      const r = await data.admin.saveClient(body);
      onSaved(r.id);
    } catch (x) {
      setErr(clientError(x instanceof Error ? x.message : ""));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4" data-testid="client-form">
      <Field label="Client name" htmlFor="cl-name">
        <input id="cl-name" className={cn(inputCls, "w-full")} value={f.name} maxLength={80} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Maple Immigration Inc." required />
      </Field>
      <Field label="Admin panel link" htmlFor="cl-admin" hint="Where their full admin opens (you sign in there with the Parlé 7 Google account).">
        <input id="cl-admin" className={cn(inputCls, "w-full")} value={f.admin_url} onChange={(e) => set("admin_url", e.target.value)} placeholder="https://admin.client-site.com" inputMode="url" required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Website (optional)" htmlFor="cl-web">
          <input id="cl-web" className={cn(inputCls, "w-full")} value={f.website} onChange={(e) => set("website", e.target.value)} placeholder="https://client-site.com" inputMode="url" />
        </Field>
        <Field label="Status" htmlFor="cl-status">
          <select id="cl-status" className={cn(inputCls, "w-full")} value={f.status} onChange={(e) => set("status", e.target.value as ClientStatus)}>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="archived">Archived</option>
          </select>
        </Field>
        <Field label="Contact name (optional)" htmlFor="cl-cname">
          <input id="cl-cname" className={cn(inputCls, "w-full")} value={f.contact_name} onChange={(e) => set("contact_name", e.target.value)} />
        </Field>
        <Field label="Contact e-mail (optional)" htmlFor="cl-cmail">
          <input id="cl-cmail" type="email" className={cn(inputCls, "w-full")} value={f.contact_email} onChange={(e) => set("contact_email", e.target.value)} />
        </Field>
      </div>
      <Field label="Notes (optional)" htmlFor="cl-notes">
        <textarea id="cl-notes" className={cn(inputCls, "h-20 w-full py-2")} maxLength={2000} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Plan, seats, renewal date…" />
      </Field>

      <p className="rounded-xl bg-light px-4 py-3 text-[13px] leading-relaxed text-slate-ink">
        Users, paying users and progress come automatically from this platform (it runs on the Parlé 7 code), every 6 hours. Nothing else to set up.
      </p>

      {err && (
        <p role="alert" className="rounded-xl bg-maple/[0.07] px-4 py-3 text-[13.5px] text-maple">
          {err}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        <button type="button" className={btnGhost} onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className={btnPrimary} disabled={!ok || busy} data-testid="client-save">
          {busy && <Loader2 size={16} className="animate-spin" />} {client ? "Save changes" : "Add client"}
        </button>
      </div>
    </form>
  );
}

/** Type the numbers by hand (for a client whose platform has no stats link yet). */
export function NumbersForm({ client, onSaved, onCancel }: { client: AdminClient; onSaved: () => void; onCancel: () => void }) {
  const l = client.latest;
  const [users, setUsers] = useState(String(l?.users ?? ""));
  const [paying, setPaying] = useState(String(l?.paying ?? ""));
  const [active, setActive] = useState(String(l?.active_7d ?? ""));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const n = (s: string) => (s.trim() === "" ? 0 : Math.round(Number(s)));
  const valid = users.trim() !== "" && [users, paying, active].every((s) => s.trim() === "" || (Number.isFinite(Number(s)) && Number(s) >= 0));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setErr(null);
    try {
      await data.admin.clientNumbers(client.id, n(users), n(paying), n(active), note.trim() || null);
      onSaved();
    } catch (x) {
      setErr(clientError(x instanceof Error ? x.message : ""));
    } finally {
      setBusy(false);
    }
  }
  const num = (id: string, label: string, v: string, on: (s: string) => void) => (
    <Field label={label} htmlFor={id}>
      <input id={id} className={cn(inputCls, "w-full tabular-nums")} inputMode="numeric" value={v} onChange={(e) => on(e.target.value.replace(/[^\d]/g, ""))} />
    </Field>
  );
  return (
    <form onSubmit={save} className="space-y-4" data-testid="numbers-form">
      <p className="text-[13.5px] text-slate-ink">Copy today's numbers from {client.name}'s admin panel. They're saved with today's date, so the graph builds up over time.</p>
      <div className="grid grid-cols-3 gap-3">
        {num("nb-users", "Users", users, setUsers)}
        {num("nb-paying", "Paying", paying, setPaying)}
        {num("nb-active", "Active 7 days", active, setActive)}
      </div>
      <Field label="Note (optional)" htmlFor="nb-note">
        <input id="nb-note" className={cn(inputCls, "w-full")} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {err && (
        <p role="alert" className="rounded-xl bg-maple/[0.07] px-4 py-3 text-[13.5px] text-maple">
          {err}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className={btnGhost} onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className={btnPrimary} disabled={!valid || busy}>
          {busy && <Loader2 size={16} className="animate-spin" />} Save numbers
        </button>
      </div>
    </form>
  );
}
