"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { formatMoney } from "@/lib/calc";
import { useT } from "@/lib/i18n";
import type { QuoteView } from "@/lib/quoteView";
import { canShareFiles, isMobileDevice, preOpenWindow, quoteLink, sendQuote, type SendAction } from "@/lib/sendQuote";
import Icon from "./Icon";

// All issued quotations, with download / WhatsApp / share again.
export default function QuotationsTab() {
  const { t, lang } = useT();
  const [rows, setRows] = useState<QuoteView[] | null>(null);
  const [q, setQ] = useState("");
  const [onlyCustomer, setOnlyCustomer] = useState(true);
  const [msg, setMsg] = useState("");
  const [busyId, setBusyId] = useState("");
  const [canShare, setCanShare] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [copiedId, setCopiedId] = useState("");
  useEffect(() => { setCanShare(canShareFiles()); setMobile(isMobileDevice()); }, []);

  useEffect(() => {
    const h = setTimeout(() => {
      api<QuoteView[]>(`/api/quotes?q=${encodeURIComponent(q.trim())}`).then(setRows).catch((e) => setMsg(e.message));
    }, 200);
    return () => clearTimeout(h);
  }, [q]);

  const shown = useMemo(() => (rows || []).filter((r) => !onlyCustomer || r.customerName), [rows, onlyCustomer]);
  const locale = lang === "it" ? "it-IT" : undefined;
  const money = (r: QuoteView, v: number) => formatMoney(v * r.exchangeRate, r.currencySymbol);

  const act = async (action: SendAction, r: QuoteView) => {
    const waWin = preOpenWindow(action);
    setBusyId(r.id);
    try {
      await sendQuote(action, r, lang, waWin);
    }
    catch (e: any) { if (waWin && !waWin.closed) waWin.close(); setMsg(e.message); }
    finally { setBusyId(""); }
  };

  const remove = async (r: QuoteView) => {
    if (!window.confirm(t("Delete {n}?", { n: r.quoteNumber }))) return;
    try {
      await api(`/api/quotes/${r.id}`, { method: "DELETE" });
      setRows((rs) => rs?.filter((x) => x.id !== r.id) ?? null);
    } catch (e: any) { setMsg(e.message); }
  };

  return (
    <div>
      <div className="qt-filters">
        <input className="cust-search" type="search" placeholder={t("Search quote no, customer or phone…")} value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="check small"><input type="checkbox" checked={onlyCustomer} onChange={(e) => setOnlyCustomer(e.target.checked)} />{t("Only quotations sent to customers")}</label>
      </div>
      {msg && <div className="small danger-text">{msg}</div>}
      {rows === null ? (
        <p className="muted small">{t("Loading…")}</p>
      ) : shown.length === 0 ? (
        <p className="muted small">{t("No quotations yet.")}</p>
      ) : (
        <>
          <div className="tiny muted" style={{ marginBottom: 6 }}>{t("{n} quotation(s)", { n: shown.length })}</div>
          <div className="sup-list">
            {shown.map((r) => (
              <div className="qt-card" key={r.id}>
                <div className="qt-top">
                  <div><b>{r.quoteNumber}</b> <span className="tiny muted">{new Date(r.createdAt).toLocaleDateString(locale)}</span></div>
                  <div className="qt-total">{money(r, r.grandTotal)}</div>
                </div>
                <div className="qt-meta">
                  {r.customerName || t("No customer")}{r.customerPhone ? ` · ${r.customerPhone}` : ""}
                  {" · "}{r.product ? `${r.product}, ` : ""}{Math.round(r.heightCm * 100) / 10} × {Math.round(r.lengthCm * 100) / 10} mm · {t("Qty")} {r.quantity}
                  {r.discountPct > 0 ? ` · ${t("Discount")} ${Math.round(r.discountPct * 100) / 100}%` : ""}
                </div>
                <div className="qt-actions">
                  <button className="btn act act-pdf sm" disabled={busyId === r.id} onClick={() => act("download", r)}><Icon name="pdf" size={15} />PDF</button>
                  <button className="btn act act-wa sm" disabled={busyId === r.id} onClick={() => act("whatsapp", r)}><Icon name="wa" size={15} />WhatsApp</button>
                  {(canShare || mobile) && <button className="btn act act-share sm" disabled={busyId === r.id} onClick={() => act("share", r)}><Icon name="share" size={15} />{t("Share")}</button>}
                  {r.shareToken && <button className="btn ghost sm" onClick={async () => {
                    const link = quoteLink(r, lang);
                    try { await navigator.clipboard.writeText(link); } catch { window.prompt(t("Copy link"), link); }
                    setCopiedId(r.id); setTimeout(() => setCopiedId(""), 2000);
                  }}>{copiedId === r.id ? t("Link copied") : t("Copy link")}</button>}
                  <button className="btn ghost sm danger-text" onClick={() => remove(r)}>{t("Delete")}</button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
