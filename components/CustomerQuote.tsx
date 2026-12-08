"use client";

import { useEffect, useState } from "react";
import { formatMoney, round2 } from "@/lib/calc";
import { companyWithDefaults, sheetCompanyName } from "@/lib/company";
import { isLang, makeT, type Lang } from "@/lib/i18n";
import { buildQuotePdf, downloadQuotePdf } from "@/lib/pdf";
import type { QuoteView as Q } from "@/lib/quoteView";
import Icon from "./Icon";

// Public page the customer opens from the link: view and download their quotation.
export default function CustomerQuote({ token }: { token: string }) {
  const [q, setQ] = useState<Q | null>(null);
  const [err, setErr] = useState("");
  const [lang, setLang] = useState<Lang>("en");
  const [busy, setBusy] = useState(false);
  const t = makeT(lang);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("lang");
    if (isLang(p)) setLang(p);
    else if ((navigator.language || "").toLowerCase().startsWith("it")) setLang("it");
    fetch(`/api/share/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "Not found"); setQ(d); })
      .catch(() => setErr("not-found"));
  }, [token]);

  const viewPdf = async () => {
    if (!q) return;
    const w = window.open("about:blank", "_blank");
    setBusy(true);
    try {
      const { doc } = await buildQuotePdf(q, lang);
      const url = URL.createObjectURL(doc.output("blob"));
      if (w && !w.closed) w.location.href = url; else window.location.href = url;
    } finally { setBusy(false); }
  };
  const download = async () => {
    if (!q) return;
    setBusy(true);
    try { await downloadQuotePdf(q, lang); } finally { setBusy(false); }
  };

  if (err) return <div className="center-msg"><h2>{t("Quotation not found")}</h2><p className="muted">{t("The link may be wrong or the quotation was removed.")}</p></div>;
  if (!q) return <div className="center-msg muted">{t("Loading…")}</div>;

  const co0 = companyWithDefaults(q.company);
  const co = { ...co0, name: sheetCompanyName(co0.name) };
  const m = (v: number) => formatMoney(v * q.exchangeRate, q.currencySymbol);
  const created = new Date(q.createdAt);
  const valid = new Date(created.getTime() + 30 * 86400_000);
  const locale = lang === "it" ? "it-IT" : "en-GB";
  const hasDisc = q.discountAmount > 0.000001;

  return (
    <div className="cq-wrap">
      <div className="cq-card">
        <div className="cq-logos">
          <img src="/api/logo/lk" alt={co.name} />
          <img src="/api/logo/it" alt="Abrasivi Lombarda" />
        </div>
        <div className="cq-head">
          <div>
            <div className="cq-label">{t("CALCULATION SHEET")}</div>
            <h1>{q.quoteNumber}</h1>
            <div className="muted small">{t("Date")}: {created.toLocaleDateString(locale)} · {t("Valid until")}: {valid.toLocaleDateString(locale)}</div>
          </div>
          <select className="lang-select" value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label={t("Language")}>
            <option value="en">EN</option>
            <option value="it">IT</option>
          </select>
        </div>
        {q.customerName && <div className="cq-for"><span className="muted small">{t("PREPARED FOR")}</span><b>{q.customerName}</b></div>}
        <div className="cq-lines">
          <div><span>{t("Description")}</span><b>{q.product || t("Abrasive item")}</b></div>
          <div><span>{t("Size")}</span><b>{round2(q.heightCm * 10)} × {round2(q.lengthCm * 10)} mm</b></div>
          <div><span>{t("Qty")}</span><b>{q.quantity}</b></div>
          <div><span>{t("Unit price")}</span><b>{m(q.originalPrice)}</b></div>
          {hasDisc && <div className="save"><span>{t("Discount")}</span><b>{round2(q.discountPct)}%</b></div>}
          <div className="cq-total"><span>{t("TOTAL")}</span><b>{m(q.grandTotal)}</b></div>
        </div>
        <div className="cq-actions">
          <button className="btn act act-pdf" disabled={busy} onClick={viewPdf}><Icon name="pdf" />{t("View PDF")}</button>
          <button className="btn act act-save" disabled={busy} onClick={download}><Icon name="save" />{t("Download PDF")}</button>
        </div>
        <div className="cq-foot muted small">
          <b>{co.name}</b>
          {co.phone && <div>{t("Tel")}: {co.phone}</div>}
        </div>
      </div>
    </div>
  );
}
