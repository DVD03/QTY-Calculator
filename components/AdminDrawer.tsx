"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Settings } from "@/lib/settings";
import SuppliersTab from "./SuppliersTab";
import CustomersTab from "./CustomersTab";
import QuotationsTab from "./QuotationsTab";
import { useT } from "@/lib/i18n";

type Tab = "suppliers" | "quotations" | "customers" | "currency" | "company";

interface Props {
  open: boolean;
  admin: boolean;
  onClose: () => void;
  onAdminChange: (admin: boolean) => void;
  onSaved: () => void;
}

export default function AdminDrawer({ open, admin, onClose, onAdminChange, onSaved }: Props) {
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [tab, setTab] = useState<Tab>("suppliers");
  const [draft, setDraft] = useState<Settings | null>(null);
  const [saved, setSaved] = useState<Settings | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [market, setMarket] = useState<Record<string, number | null>>({});
  const { t } = useT();

  useEffect(() => {
    if (open && admin) {
      api<Settings>("/api/admin/settings")
        .then((s) => { setDraft(s); setSaved(s); })
        .catch((e) => { setMsg(e.message); onAdminChange(false); });
    }
    if (!open) { setPin(""); setPinError(""); setMsg(""); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, admin]);

  const unlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError("");
    try {
      await api("/api/admin/unlock", { body: { pin } });
      setPin("");
      onAdminChange(true);
    } catch (err: any) {
      setPinError(err.message);
      setPin("");
    }
  };

  const lock = async () => {
    await api("/api/admin/lock", { body: {} });
    setDraft(null);
    onAdminChange(false);
    onClose();
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    setMsg("");
    try {
      const s = await api<Settings>("/api/admin/settings", { method: "PUT", body: draft });
      setDraft(s);
      setSaved(s);
      setMsg("Saved");
      onSaved();
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const fetchLive = async () => {
    setBusy(true);
    setMsg("");
    try {
      if (JSON.stringify(draft) !== JSON.stringify(saved)) await api("/api/admin/settings", { method: "PUT", body: draft });
      const r = await api<{ settings: Settings; market: Record<string, number | null>; updated: number; asOf: string }>(
        "/api/admin/rates/live", { body: {} }
      );
      setDraft(r.settings);
      setSaved(r.settings);
      setMarket(r.market);
      setMsg(t("Live rates fetched ({d}). {n} unlocked rate(s) updated.", { d: r.asOf, n: r.updated }));
      onSaved();
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));
  const numVal = (v: string) => (v === "" ? 0 : parseFloat(v));
  const dirty = draft && saved && JSON.stringify(draft) !== JSON.stringify(saved);
  const base = draft?.baseCurrency || "";

  return (
    <>
      <div className={`overlay ${open ? "show" : ""}`} onClick={onClose} />
      <aside className={`drawer ${open ? "open" : ""}`} aria-hidden={!open}>
        <div className="drawer-head">
          <h2>{t("Admin panel")}</h2>
          <div>
            {admin && <button className="btn ghost sm" onClick={lock}>{t("Lock")}</button>}
            <button className="btn ghost sm" onClick={onClose} aria-label={t("Close")}>✕</button>
          </div>
        </div>

        {!admin ? (
          <form className="pin-form" onSubmit={unlock}>
            <p className="muted">{t("Enter the 4-digit admin PIN")}</p>
            <input
              className="pin-input" type="password" inputMode="numeric" autoComplete="off" maxLength={4}
              value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))} autoFocus={open}
            />
            {pinError && <div className="danger">{pinError}</div>}
            <button className="btn primary" disabled={pin.length !== 4}>{t("Unlock")}</button>
          </form>
        ) : !draft ? (
          <p className="muted pad">{t("Loading…")}</p>
        ) : (
          <>
            <nav className="tabs">
              <button className={tab === "suppliers" ? "on" : ""} onClick={() => setTab("suppliers")}>{t("Producers")}</button>
              <button className={tab === "quotations" ? "on" : ""} onClick={() => setTab("quotations")}>{t("Quotations")}</button>
              <button className={tab === "customers" ? "on" : ""} onClick={() => setTab("customers")}>{t("Customers")}</button>
              <button className={tab === "currency" ? "on" : ""} onClick={() => setTab("currency")}>{t("Currency")}</button>
              <button className={tab === "company" ? "on" : ""} onClick={() => setTab("company")}>{t("Company")}</button>
            </nav>

            <div className="drawer-body">
              {tab === "currency" && (
                <>
                  <label>{t("Base currency (all costs are stored in this)")}
                    <select value={draft.baseCurrency} onChange={(e) => set("baseCurrency", e.target.value)}>
                      {draft.currencies.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
                    </select>
                  </label>
                  {saved && draft.baseCurrency !== saved.baseCurrency && (
                    <div className="warn">{t("On save, all costs and rates are converted to {c} at the current rate, so prices stay the same.", { c: draft.baseCurrency })}</div>
                  )}
                  <div className="fx-wrap"><table className="fx">
                    <thead>
                      <tr><th>{t("Code")}</th><th>{t("Symbol")}</th><th>1 {saved?.baseCurrency} =</th><th title={t("Locked rates are not changed by Fetch live rates")}>{t("Lock")}</th><th>{t("Show")}</th><th></th></tr>
                    </thead>
                    <tbody>
                      {draft.currencies.map((c, i) => {
                        const upd = (patch: Partial<typeof c>) => set("currencies", draft.currencies.map((x, j) => (j === i ? { ...x, ...patch } : x)));
                        const isBase = c.code === saved?.baseCurrency;
                        return (
                          <tr key={i}>
                            <td><input value={c.code} maxLength={3} onChange={(e) => upd({ code: e.target.value.toUpperCase() })} /></td>
                            <td><input value={c.symbol} onChange={(e) => upd({ symbol: e.target.value })} /></td>
                            <td>
                              <input type="number" step="any" disabled={isBase} value={isBase ? 1 : c.rate} onChange={(e) => upd({ rate: numVal(e.target.value) })} />
                              {market[c.code] != null && !isBase && <div className="tiny muted">{t("market")} {market[c.code]}</div>}
                            </td>
                            <td><input type="checkbox" checked={c.locked} disabled={isBase} onChange={(e) => upd({ locked: e.target.checked })} /></td>
                            <td><input type="checkbox" checked={c.active} disabled={isBase} onChange={(e) => upd({ active: e.target.checked })} /></td>
                            <td>{!isBase && <button className="icon-btn" onClick={() => set("currencies", draft.currencies.filter((_, j) => j !== i))}>✕</button>}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table></div>
                  <div className="btn-row">
                    <button className="btn ghost sm" onClick={() => set("currencies", [...draft.currencies, { code: "", symbol: "", rate: 1, locked: true, active: true }])}>{t("+ Add currency")}</button>
                    <button className="btn sm" disabled={busy} onClick={fetchLive}>{t("Fetch live rates")}</button>
                  </div>
                  <p className="muted small">{t("Locked = your own custom/bank rate, kept as typed. Unlocked rates are replaced when you fetch live market rates.")}</p>
                </>
              )}

              {tab === "company" && <CompanyTab draft={draft} set={set} />}
              {tab === "suppliers" && <SuppliersTab base={base} onChanged={onSaved} />}
              {tab === "customers" && <CustomersTab />}
              {tab === "quotations" && <QuotationsTab />}
            </div>

            {(tab === "currency" || tab === "company") && <div className="drawer-foot">
              <span className={`small ${msg === "Saved" ? "ok" : "muted"}`}>{msg === "Saved" ? t("Saved") : msg || (dirty ? t("Unsaved changes") : "")}</span>
              <div>
                <button className="btn ghost sm" disabled={!dirty || busy} onClick={() => setDraft(saved)}>{t("Reset")}</button>
                <button className="btn primary sm" disabled={!dirty || busy} onClick={save}>{t("Save changes")}</button>
              </div>
            </div>}
          </>
        )}
      </aside>
    </>
  );
}

function CompanyTab({ draft, set }: { draft: Settings; set: <K extends keyof Settings>(k: K, v: Settings[K]) => void }) {
  const c = draft.company;
  const upd = (patch: Partial<Settings["company"]>) => set("company", { ...c, ...patch });
  const [cur, setCur] = useState("");
  const [nxt, setNxt] = useState("");
  const [pinMsg, setPinMsg] = useState("");
  const [logs, setLogs] = useState<any[] | null>(null);
  const { t } = useT();

  const onLogo = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 250_000) return alertMsg(t("Logo must be under 250 KB"));
    const r = new FileReader();
    r.onload = () => upd({ logoDataUrl: String(r.result) });
    r.readAsDataURL(f);
  };
  const alertMsg = (m: string) => setPinMsg(m);

  const changePin = async () => {
    try {
      await api("/api/admin/pin", { body: { currentPin: cur, newPin: nxt } });
      setPinMsg(t("PIN changed"));
      setCur(""); setNxt("");
    } catch (e: any) {
      setPinMsg(e.message);
    }
  };

  return (
    <>
      <p className="muted small">{t("Shown on the calculator and on customer PDF quotes.")}</p>
      <label>{t("Company name")}<input value={c.name} onChange={(e) => upd({ name: e.target.value })} /></label>
      <label>{t("Address")}<textarea rows={2} value={c.address} onChange={(e) => upd({ address: e.target.value })} /></label>
      <div className="row2">
        <label>{t("Phone")}<input value={c.phone} onChange={(e) => upd({ phone: e.target.value })} /></label>
        <label>{t("Email")}<input value={c.email} onChange={(e) => upd({ email: e.target.value })} /></label>
      </div>
      <label>{t("VAT / Tax registration no.")}<input value={c.vat} onChange={(e) => upd({ vat: e.target.value })} /></label>
      <label>{t("Quote footer note")}<textarea rows={2} value={c.quoteFooter} onChange={(e) => upd({ quoteFooter: e.target.value })} /></label>
      <label>{t("Logo (PNG or JPG, under 250 KB)")}
        <input type="file" accept="image/png,image/jpeg" onChange={(e) => onLogo(e.target.files?.[0])} />
      </label>
      {c.logoDataUrl && (
        <div className="logo-preview">
          <img src={c.logoDataUrl} alt="logo" />
          <button className="btn ghost sm" onClick={() => upd({ logoDataUrl: "" })}>{t("Remove logo")}</button>
        </div>
      )}

      <h3>{t("Change admin PIN")}</h3>
      <div className="row2">
        <input type="password" inputMode="numeric" maxLength={4} placeholder={t("Current PIN")} value={cur} onChange={(e) => setCur(e.target.value.replace(/\D/g, ""))} />
        <input type="password" inputMode="numeric" maxLength={4} placeholder={t("New PIN")} value={nxt} onChange={(e) => setNxt(e.target.value.replace(/\D/g, ""))} />
      </div>
      <button className="btn sm" disabled={cur.length !== 4 || nxt.length !== 4} onClick={changePin}>{t("Change PIN")}</button>
      {pinMsg && <div className="small muted">{pinMsg}</div>}

      <h3>{t("Rate change history")}</h3>
      {logs === null ? (
        <button className="btn ghost sm" onClick={() => api("/api/admin/logs").then(setLogs).catch((e) => setPinMsg(e.message))}>{t("Show history")}</button>
      ) : logs.length === 0 ? (
        <p className="muted small">{t("No changes yet.")}</p>
      ) : (
        <div className="log-list">
          {logs.map((l) => (
            <div key={l._id} className="log">
              <div className="tiny muted">{new Date(l.createdAt).toLocaleString()} · {l.source}</div>
              <div><b>{l.field}</b>: {short(l.oldValue)} → {short(l.newValue)}</div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

const short = (v: unknown) => {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s && s.length > 80 ? s.slice(0, 80) + "…" : s;
};
