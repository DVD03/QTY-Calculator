"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/lib/i18n";
import { waLink } from "@/lib/phone";
import type { CustomerView } from "@/models/Customer";

type Draft = { id?: string; name: string; phone: string };

export default function CustomersTab() {
  const { t, lang } = useT();
  const [list, setList] = useState<CustomerView[] | null>(null);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Draft | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => api<CustomerView[]>("/api/admin/customers").then(setList).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (list || []).filter((c) => !s || c.name.toLowerCase().includes(s) || c.phone.replace(/\s/g, "").includes(s.replace(/\s/g, "")));
  }, [list, q]);

  const save = async () => {
    if (!edit) return;
    if (!edit.name.trim()) return setMsg(t("Enter the customer name"));
    setBusy(true); setMsg("");
    try {
      if (edit.id) await api(`/api/admin/customers/${edit.id}`, { method: "PUT", body: edit });
      else await api("/api/admin/customers", { body: edit });
      setEdit(null);
      await load();
    } catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  };

  const remove = async (c: CustomerView) => {
    if (!window.confirm(t('Delete customer "{n}"?', { n: c.name }))) return;
    setBusy(true);
    try { await api(`/api/admin/customers/${c.id}`, { method: "DELETE" }); await load(); }
    catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  };

  if (edit)
    return (
      <div className="sup-edit">
        <h3 style={{ marginTop: 0 }}>{edit.id ? t("Edit customer") : t("New customer")}</h3>
        <label>{t("Customer name")}<input value={edit.name} autoFocus onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
        <label>{t("Phone number")}<input type="tel" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} placeholder="+94 77 123 4567" /></label>
        {msg && <div className="small danger-text">{msg}</div>}
        <div className="btn-row">
          <button className="btn ghost sm" disabled={busy} onClick={() => { setEdit(null); setMsg(""); }}>{t("Cancel")}</button>
          <button className="btn primary sm" disabled={busy} onClick={save}>{t("Save customer")}</button>
        </div>
      </div>
    );

  return (
    <div>
      <div className="sup-top">
        <input className="cust-search" placeholder={t("Search name or phone…")} value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn primary sm" onClick={() => { setMsg(""); setEdit({ name: "", phone: "" }); }}>{t("+ Add customer")}</button>
      </div>
      <p className="muted small" style={{ margin: "0 0 8px" }}>{t("Customers are saved automatically when you create a quotation.")}</p>
      {msg && <div className="small danger-text">{msg}</div>}
      {list === null ? (
        <p className="muted small">{t("Loading…")}</p>
      ) : shown.length === 0 ? (
        <p className="muted small">{t("No customers yet.")}</p>
      ) : (
        <div className="sup-list">
          {shown.map((c) => (
            <div className="sup-card cust-card" key={c.id}>
              <div className="sup-card-head">
                <div>
                  <b>{c.name}</b>
                  <div className="tiny muted">
                    {c.phone || "—"}
                    {c.quoteCount > 0 && <> · {t("{n} quotation(s)", { n: c.quoteCount })}</>}
                    {c.lastQuoteAt && <> · {t("last")} {new Date(c.lastQuoteAt).toLocaleDateString(lang === "it" ? "it-IT" : undefined)}{c.lastQuoteNumber ? ` (${c.lastQuoteNumber})` : ""}</>}
                  </div>
                </div>
                <div className="cust-actions">
                  {c.phone && <a className="btn ghost sm wa-text" href={waLink(c.phone, "")} target="_blank" rel="noreferrer">WhatsApp</a>}
                  <button className="btn ghost sm" onClick={() => { setMsg(""); setEdit({ id: c.id, name: c.name, phone: c.phone }); }}>{t("Edit")}</button>
                  <button className="btn ghost sm danger-text" disabled={busy} onClick={() => remove(c)}>{t("Delete")}</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
