"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import type { SupplierView } from "@/models/Supplier";
import { useT } from "@/lib/i18n";

type DraftProduct = { id?: string; name: string; grossPrice: string };
type Draft = { id?: string; name: string; products: DraftProduct[] };

const toDraft = (s: SupplierView): Draft => ({
  id: s.id,
  name: s.name,
  products: s.products.map((p) => ({ id: p.id, name: p.name, grossPrice: String(p.grossPrice) })),
});

export default function SuppliersTab({ base, onChanged }: { base: string; onChanged: () => void }) {
  const [list, setList] = useState<SupplierView[] | null>(null);
  const [edit, setEdit] = useState<Draft | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const { t } = useT();
  const fileRef = useRef<HTMLInputElement>(null);
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setOpenIds((o) => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const [importMsg, setImportMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setImportMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch("/api/admin/suppliers/import", { method: "POST", body: fd });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || `Import failed (${r.status})`);
      setImportMsg({ ok: true, text: t("Imported {rows} rows: {pa} new producer(s), {na} new product(s), {pu} price(s) updated.", { rows: d.rows, pa: d.producersAdded, na: d.productsAdded, pu: d.pricesUpdated }) });
      await load();
      onChanged();
    } catch (e: any) {
      setImportMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const load = () => api<SupplierView[]>("/api/suppliers").then(setList).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!edit) return;
    if (!edit.name.trim()) return setMsg(t("Enter a producer name"));
    setBusy(true);
    setMsg("");
    try {
      const body = { name: edit.name, products: edit.products.map((p) => ({ id: p.id, name: p.name, grossPrice: p.grossPrice })) };
      if (edit.id) await api(`/api/admin/suppliers/${edit.id}`, { method: "PUT", body });
      else await api("/api/admin/suppliers", { body });
      setEdit(null);
      setMsg("Saved");
      await load();
      onChanged();
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (s: SupplierView) => {
    if (!window.confirm(t('Delete producer "{n}" and all its products?', { n: s.name }))) return;
    setBusy(true);
    try {
      await api(`/api/admin/suppliers/${s.id}`, { method: "DELETE" });
      await load();
      onChanged();
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const updP = (i: number, patch: Partial<DraftProduct>) =>
    setEdit((d) => (d ? { ...d, products: d.products.map((p, j) => (j === i ? { ...p, ...patch } : p)) } : d));

  if (edit)
    return (
      <div className="sup-edit">
        <h3 style={{ marginTop: 0 }}>{edit.id ? t("Edit producer") : t("New producer")}</h3>
        <label>
          {t("Producer name")}
          <input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder={t("e.g. Abrasive Lombarda")} autoFocus />
        </label>
        <div className="sup-prod-head">
          <span>{t("Product")}</span>
          <span>{t("Gross price")} ({base} / m²)</span>
          <span />
        </div>
        {edit.products.map((p, i) => (
          <div className="sup-prod-row" key={p.id || `new-${i}`}>
            <input value={p.name} placeholder={t("Product name")} onChange={(e) => updP(i, { name: e.target.value })} />
            <input type="number" min="0" step="any" inputMode="decimal" value={p.grossPrice} placeholder="0" onChange={(e) => updP(i, { grossPrice: e.target.value })} />
            <button className="icon-btn" aria-label={t("Delete product")} onClick={() => setEdit({ ...edit, products: edit.products.filter((_, j) => j !== i) })}>✕</button>
          </div>
        ))}
        <button className="btn ghost sm" onClick={() => setEdit({ ...edit, products: [...edit.products, { name: "", grossPrice: "" }] })}>{t("+ Add product")}</button>
        {msg && <div className="small danger-text" style={{ marginTop: 8 }}>{msg}</div>}
        <div className="btn-row">
          <button className="btn ghost sm" disabled={busy} onClick={() => { setEdit(null); setMsg(""); }}>{t("Cancel")}</button>
          <button className="btn primary sm" disabled={busy} onClick={save}>{t("Save producer")}</button>
        </div>
      </div>
    );

  return (
    <div>
      <div className="sup-top">
        <p className="muted small" style={{ margin: 0 }}>{t("Producers and their products. The gross price is used as the sand paper cost.")}</p>
        <button className="btn primary sm" onClick={() => { setMsg(""); setEdit({ name: "", products: [{ name: "", grossPrice: "" }] }); }}>{t("+ Add producer")}</button>
      </div>
      <div className="import-box">
        <div>
          <b>{t("Bulk import from Excel")}</b>
          <div className="tiny muted">{t("Columns: Producer | Product | Price (gross price per m²). New rows are added, prices are updated.")}</div>
        </div>
        <div className="import-actions">
          <a className="btn ghost sm" href="/producer-import-template.xlsx" download>{t("Download template")}</a>
          <button className="btn sm" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? t("Please wait…") : t("Upload Excel")}</button>
          <input ref={fileRef} type="file" hidden accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={(e) => importFile(e.target.files?.[0])} />
        </div>
        {importMsg && <div className={`small ${importMsg.ok ? "ok" : "danger-text"}`}>{importMsg.text}</div>}
      </div>
      {list && list.length > 0 && <div className="tiny muted" style={{ margin: "4px 0 6px" }}>{t("{p} producers, {n} products", { p: list.length, n: list.reduce((a, s) => a + s.products.length, 0) })}</div>}
      {msg && <div className={`small ${msg === "Saved" ? "ok" : "danger-text"}`}>{msg === "Saved" ? t("Saved") : msg}</div>}
      {list === null ? (
        <p className="muted small">{t("Loading…")}</p>
      ) : list.length === 0 ? (
        <p className="muted small">{t("No producers yet. Click “+ Add producer”.")}</p>
      ) : (
        <div className="sup-list">
          {list.map((s) => (
            <div className="sup-card" key={s.id}>
              <div className="sup-card-head">
                <button className="sup-name" onClick={() => toggle(s.id)} aria-expanded={openIds.has(s.id)}>
                  <b>{s.name}</b> <span className="tiny muted">{t("{n} products", { n: s.products.length })}{s.products.some((p) => !p.grossPrice) ? ` · ${t("{n} without price", { n: s.products.filter((p) => !p.grossPrice).length })}` : ""}</span>
                  <span className="chev">{openIds.has(s.id) ? "▲" : "▼"}</span>
                </button>
                <div className="sup-card-btns">
                  <button className="btn ghost sm" onClick={() => { setMsg(""); setEdit(toDraft(s)); }}>{t("Edit")}</button>
                  <button className="btn ghost sm danger-text" disabled={busy} onClick={() => remove(s)}>{t("Delete")}</button>
                </div>
              </div>
              {!openIds.has(s.id) ? null : s.products.length === 0 ? (
                <div className="tiny muted">{t("No products")}</div>
              ) : (
                s.products.map((p) => (
                  <div className="sup-prod" key={p.id}>
                    <span>{p.name}</span>
                    <span>{p.grossPrice.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })} {base}/m²</span>
                  </div>
                ))
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
