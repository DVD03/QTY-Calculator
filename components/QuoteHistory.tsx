"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { formatMoney, round2 } from "@/lib/calc";
import type { QuoteView } from "@/lib/quoteView";
import { downloadQuotePdf } from "@/lib/pdf";
import { useT } from "@/lib/i18n";

interface Props {
  admin: boolean;
  currencies: { code: string }[];
  onClose: () => void;
}

export default function QuoteHistory({ admin, currencies, onClose }: Props) {
  const [q, setQ] = useState("");
  const [currency, setCurrency] = useState("");
  const [rows, setRows] = useState<QuoteView[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<QuoteView | null>(null);
  const { t, lang } = useT();
  const locale = lang === "it" ? "it-IT" : undefined;
  const pdf = (r: QuoteView) => downloadQuotePdf(r, lang);

  useEffect(() => {
    const t = setTimeout(() => {
      const p = new URLSearchParams();
      if (q) p.set("q", q);
      if (currency) p.set("currency", currency);
      api<QuoteView[]>(`/api/quotes?${p}`).then(setRows).catch((e) => setError(e.message));
    }, 200);
    return () => clearTimeout(t);
  }, [q, currency, admin]);

  // Values are stored in base currency; show them at the snapshot exchange rate.
  const m = (r: QuoteView, base: number | undefined) => formatMoney((base ?? 0) * r.exchangeRate, r.currencySymbol);

  const remove = async (r: QuoteView) => {
    if (!window.confirm(t("Delete {n}?", { n: r.quoteNumber }))) return;
    await api(`/api/quotes/${r.id}`, { method: "DELETE" });
    setRows((rs) => rs?.filter((x) => x.id !== r.id) ?? null);
    setOpen(null);
  };

  return (
    <div className="modal-wrap" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h2>{t("Saved quotes")}</h2>
          <button className="btn ghost sm" onClick={onClose} aria-label={t("Close")}>✕</button>
        </div>
        <div className="filters">
          <input placeholder={t("Search quote ID, customer or project…")} value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            <option value="">{t("All currencies")}</option>
            {currencies.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
          </select>
        </div>
        {error && <div className="danger">{error}</div>}
        <div className="table-wrap">
          <table className="history responsive">
            <thead>
              <tr>
                <th>{t("Quote ID")}</th><th>{t("Date")}</th><th>{t("Customer")}</th><th>{t("Size (cm)")}</th><th>{t("Qty")}</th><th>{t("Curr.")}</th>
                <th>{t("Disc.")}</th><th className="num">{t("Final total")}</th>{admin && <th className="num">{t("Net profit")}</th>}<th></th>
              </tr>
            </thead>
            <tbody>
              {rows?.map((r) => (
                <tr key={r.id} onClick={() => setOpen(r)} className="clickable">
                  <td data-label={t("Quote ID")}><b>{r.quoteNumber}</b></td>
                  <td data-label={t("Date")}>{new Date(r.createdAt).toLocaleDateString(locale)}</td>
                  <td data-label={t("Customer")}><span>{r.customerName || <span className="muted">—</span>}{r.customerPhone && <div className="tiny muted">{r.customerPhone}</div>}{r.projectRef && <div className="tiny muted">{r.projectRef}</div>}</span></td>
                  <td data-label={t("Size (cm)")}>{r.lengthCm} × {r.heightCm}</td>
                  <td data-label={t("Qty")}>{r.quantity}</td>
                  <td data-label={t("Currency")}>{r.currency}</td>
                  <td data-label={t("Discount")}>{round2(r.discountPct)}%</td>
                  <td className="num" data-label={t("Final total")}>{m(r, r.grandTotal)}</td>
                  {admin && <td className="num" data-label={t("Net profit")}>{m(r, r.grandProfit)}</td>}
                  <td className="td-action"><button className="btn ghost sm" onClick={(e) => { e.stopPropagation(); pdf(r); }}>{t("PDF")}</button></td>
                </tr>
              ))}
              {rows?.length === 0 && (
                <tr><td colSpan={admin ? 10 : 9} className="muted center">{t("No quotes found.")}</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {open && (
          <div className="detail">
            <div className="quote-head">
              <h3>{open.quoteNumber}</h3>
              <button className="btn ghost sm" onClick={() => setOpen(null)}>✕</button>
            </div>
            <div className="detail-grid">
              <div>{t("Customer")}</div><div>{open.customerName || "—"}{open.customerPhone ? ` · ${open.customerPhone}` : ""}</div>
              <div>{t("Project")}</div><div>{open.projectRef || "—"}</div>
              <div>{t("Size")}</div><div>{open.lengthCm} × {open.heightCm} cm ({round2(open.areaSqm)} m²), {open.tapeEdges} {t("edge(s)")}</div>
              <div>{t("Currency")}</div><div>{open.currency} @ {open.exchangeRate} {t("per")} {open.baseCurrency} ({t("saved rate")})</div>
              <div>{t("Original / unit")}</div><div>{m(open, open.originalPrice)}</div>
              <div>{t("Discount")}</div><div>{round2(open.discountPct)}% (-{m(open, open.discountAmount)} / {t("unit")})</div>
              <div>{t("Final / unit")}</div><div>{m(open, open.finalPrice)}</div>
              <div>{t("Grand total")} × {open.quantity}</div><div><b>{m(open, open.grandTotal)}</b></div>
              {admin && (
                <>
                  <div>{t("Unit cost")}</div><div>{m(open, open.unitCost)}</div>
                  <div>{t("Markup")}</div><div>{open.multiplier}× {open.tierName ? `(${open.tierName})` : ""}</div>
                  <div>{t("Net profit / unit")}</div><div>{m(open, open.netProfit)} ({round2(open.marginPct ?? 0).toFixed(1)}%)</div>
                  <div>{t("Rates used")}</div>
                  {open.costSnapshot?.mode === "simple" ? (
                  <div className="tiny">
                    {open.costSnapshot.supplierName ? `${t("Producer")} ${open.costSnapshot.supplierName}${open.costSnapshot.productName ? ", " + t("Product").toLowerCase() + " " + open.costSnapshot.productName : ""}, ` : ""}
                    {open.costSnapshot.grossPrice ? `${t("Gross price")} ${open.costSnapshot.grossPrice}/m², ${t("Producer discount")} ${open.costSnapshot.supplierDiscountValue}${open.costSnapshot.supplierDiscountType === "amount" ? "/m²" : "%"}, ` : ""}{t("Sandpaper cost")} {open.costSnapshot.sandpaperRate}/m², {t("tape")} {open.costSnapshot.tapeRate}/cm, {t("labour/day")} {open.costSnapshot.labourPerDay},{" "}
                    {t("items/day")} {open.costSnapshot.itemCount}, {t("base cost")} {open.costSnapshot.baseCost}, × {open.costSnapshot.multiplier} + {open.costSnapshot.markupPct}% — {t("in")} {open.baseCurrency}
                  </div>
                  ) : (
                  <div className="tiny">
                    {t("Sand paper")} {open.costSnapshot?.sandpaperRate}/m², {t("tape")} {open.costSnapshot?.tapeRate}/cm ({open.costSnapshot?.tapeMode}),{" "}
                    {t("mfg")} {open.costSnapshot?.mfgBase}, {t("labor")} {open.costSnapshot?.laborCost} ({open.costSnapshot?.laborMode})
                    {open.costSnapshot?.overheads?.map((o: any) => `, ${o.name} ${o.amount}`).join("")} — {t("in")} {open.baseCurrency}
                  </div>
                  )}
                </>
              )}
            </div>
            <div className="btn-row">
              <button className="btn primary sm" onClick={() => pdf(open)}>{t("Download PDF")}</button>
              {admin && <button className="btn ghost sm danger-text" onClick={() => remove(open)}>{t("Delete")}</button>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
