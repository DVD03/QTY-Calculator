"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { formatMoney, round2 } from "@/lib/calc";
import type { PublicSettings } from "@/lib/settings";
import AdminDrawer from "./AdminDrawer";
import QuoteHistory from "./QuoteHistory";
import { downloadQuotePdf } from "@/lib/pdf";

type Currency = { code: string; symbol: string; rate: number };
interface CalcResponse {
  baseCurrency: string;
  currency: Currency;
  quantity: number;
  customer: {
    areaSqm: number; originalPrice: number; discountPct: number; discountAmount: number; discountClamped: boolean;
    finalPrice: number; grandTotal: number; grandOriginal: number; grandDiscount: number;
  };
  admin?: {
    multiplier: number;
    lowProfit: boolean;
    minProfitMarginPct: number;
    breakdown: {
      sandpaperCost: number; tapeCost: number; tapeLengthCm: number; mfgBase: number; laborCost: number;
      overheadsCost: number; overheadLines: { name: string; amount: number }[];
      materialsAndMfg: number; laborAndOverheads: number; unitCost: number; netProfit: number; marginPct: number;
      actualMultiple: number; grandCost: number; grandProfit: number;
    };
  };
}

export default function Calculator() {
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [loadError, setLoadError] = useState("");
  const [admin, setAdmin] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [customerName, setCustomerName] = useState("");
  const [projectRef, setProjectRef] = useState("");
  const [lengthCm, setLengthCm] = useState("200");
  const [heightCm, setHeightCm] = useState("30");
  const [tapeEdges, setTapeEdges] = useState<1 | 2>(1);
  const [quantity, setQuantity] = useState("1");
  const [currency, setCurrency] = useState("");
  const [tierName, setTierName] = useState("");
  const [discountType, setDiscountType] = useState<"pct" | "amount">("pct");
  const [discountPctText, setDiscountPctText] = useState("0");
  const [discountAmtText, setDiscountAmtText] = useState("");

  const [res, setRes] = useState<CalcResponse | null>(null);
  const [calcError, setCalcError] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [settingsVersion, setSettingsVersion] = useState(0);

  const loadSettings = useCallback(async () => {
    try {
      const s = await api<PublicSettings>("/api/settings");
      setSettings(s);
      setCurrency((c) => (c && s.currencies.some((x) => x.code === c) ? c : s.baseCurrency));
      setLoadError("");
    } catch (e: any) {
      setLoadError(e.message);
    }
  }, []);

  useEffect(() => {
    loadSettings();
    api<{ admin: boolean }>("/api/admin/status").then((r) => setAdmin(r.admin)).catch(() => {});
  }, [loadSettings]);

  // Ctrl + Shift + H opens the hidden admin drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "h") {
        e.preventDefault();
        setDrawerOpen((o) => !o);
      }
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const request = {
    lengthCm: parseFloat(lengthCm) || 0,
    heightCm: parseFloat(heightCm) || 0,
    tapeEdges,
    quantity: parseInt(quantity) || 1,
    currency,
    tierName,
    discountType,
    discountValue: parseFloat(discountType === "pct" ? discountPctText : discountAmtText) || 0,
  };
  const reqKey = JSON.stringify(request);

  // Live recalculation on the server (costs never reach the browser unless admin)
  const seq = useRef(0);
  useEffect(() => {
    if (!settings || !currency) return;
    const my = ++seq.current;
    const t = setTimeout(async () => {
      try {
        const r = await api<CalcResponse>("/api/calculate", { body: JSON.parse(reqKey) });
        if (my !== seq.current) return;
        setRes(r);
        setCalcError("");
        // two-way discount sync: fill in the field the user did not type in
        const fx = r.currency.rate;
        if (discountType === "pct") setDiscountAmtText(r.customer.discountAmount ? String(round2(r.customer.discountAmount * fx)) : "");
        else setDiscountPctText(String(round2(r.customer.discountPct)));
      } catch (e: any) {
        if (my === seq.current) setCalcError(e.message);
      }
    }, 150);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reqKey, settings, admin, settingsVersion]);

  const sym = res?.currency.symbol ?? "";
  const fx = res?.currency.rate ?? 1;
  const m = (base: number) => formatMoney(base * fx, sym);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const saveQuote = async (andPdf: boolean) => {
    setSaving(true);
    try {
      const q = await api("/api/quotes", { body: { ...request, customerName, projectRef } });
      flash(`Saved ${q.quoteNumber}`);
      if (andPdf) await downloadQuotePdf(q);
    } catch (e: any) {
      flash(e.message);
    } finally {
      setSaving(false);
    }
  };

  const onAdminChange = (isAdmin: boolean) => {
    setAdmin(isAdmin);
  };
  const onSettingsSaved = () => {
    loadSettings();
    setSettingsVersion((v) => v + 1);
  };

  if (loadError)
    return (
      <div className="center-msg">
        <h2>Can&apos;t load settings</h2>
        <p>{loadError}</p>
        <p className="muted">Check MONGODB_URI in .env.local and that this computer&apos;s IP is allowed in MongoDB Atlas Network Access.</p>
        <button className="btn" onClick={loadSettings}>Retry</button>
      </div>
    );
  if (!settings) return <div className="center-msg muted">Loading…</div>;

  const c = res?.customer;
  const hasDiscount = !!c && c.discountAmount > 0.000001;
  const company = settings.company;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          {company.logoDataUrl ? <img src={company.logoDataUrl} alt="" className="logo" /> : <div className="logo-mark">G</div>}
          <div>
            <div className="brand-name">{company.name || "GLX Calculator"}</div>
            <div className="brand-sub">Quotation Calculator</div>
          </div>
        </div>
        <div className="topbar-actions">
          <select className="currency-select" value={currency} onChange={(e) => { setDiscountType("pct"); setCurrency(e.target.value); }} aria-label="Currency">
            {settings.currencies.map((x) => (
              <option key={x.code} value={x.code}>
                {x.code} {x.symbol.trim()}
              </option>
            ))}
          </select>
          <button className="btn ghost" onClick={() => setHistoryOpen(true)}>
            <span className="hide-xs">Saved </span>Quotes
          </button>
          <button className="btn ghost" onClick={() => setDrawerOpen(true)}>
            <span className="hide-xs">Advanced </span>Settings
          </button>
        </div>
      </header>

      <main className="grid">
        <section className="card inputs">
          <h2>Quote details</h2>
          <div className="row2">
            <label>
              Customer name
              <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="e.g. ABC Interiors" />
            </label>
            <label>
              Project reference
              <input value={projectRef} onChange={(e) => setProjectRef(e.target.value)} placeholder="optional" />
            </label>
          </div>

          <div className="row2">
            <label>
              Length (cm)
              <input type="number" min="0" step="any" value={lengthCm} onChange={(e) => setLengthCm(e.target.value)} />
            </label>
            <label>
              Height (cm)
              <input type="number" min="0" step="any" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} />
            </label>
          </div>
          <div className="area-badge">
            Area: <b>{(c?.areaSqm ?? 0).toLocaleString("en-US", { maximumFractionDigits: 4 })} m²</b>
            <span className="muted"> ({((parseFloat(lengthCm) || 0) * (parseFloat(heightCm) || 0)).toLocaleString("en-US")} cm²)</span>
          </div>

          <div className="row2">
            <div className="field">
              <span className="label">Tape edges</span>
              <div className="seg">
                <button className={tapeEdges === 1 ? "on" : ""} onClick={() => setTapeEdges(1)}>1 Edge</button>
                <button className={tapeEdges === 2 ? "on" : ""} onClick={() => setTapeEdges(2)}>2 Edges</button>
              </div>
            </div>
            <label>
              Quantity
              <input type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </label>
          </div>

          {settings.tiers.length > 0 && (
            <label>
              Pricing tier
              <select value={tierName} onChange={(e) => setTierName(e.target.value)}>
                <option value="">Standard</option>
                {settings.tiers.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </label>
          )}

          <div className="field">
            <span className="label">Discount (max {settings.maxDiscountPct}%)</span>
            <div className="row2 tight">
              <div className={`affix ${discountType === "pct" ? "active" : ""}`}>
                <input
                  type="number" min="0" step="any" value={discountPctText}
                  onFocus={() => setDiscountType("pct")}
                  onChange={(e) => { setDiscountType("pct"); setDiscountPctText(e.target.value); }}
                />
                <span>%</span>
              </div>
              <div className={`affix ${discountType === "amount" ? "active" : ""}`}>
                <span>{sym.trim() || currency}</span>
                <input
                  type="number" min="0" step="any" value={discountAmtText} placeholder="per unit"
                  onFocus={() => setDiscountType("amount")}
                  onChange={(e) => { setDiscountType("amount"); setDiscountAmtText(e.target.value); }}
                />
              </div>
            </div>
            {c?.discountClamped && <div className="warn">Discount limited to the maximum of {settings.maxDiscountPct}%.</div>}
          </div>
        </section>

        <section className="right">
          <div className="card quote">
            <div className="quote-head">
              <h2>Quotation</h2>
              <span className="pill">{res?.currency.code}</span>
            </div>
            {calcError && <div className="warn">{calcError}</div>}
            {c && (
              <>
                <div className="line">
                  <span>Original price (per unit)</span>
                  <span className={hasDiscount ? "strike" : ""}>{m(c.originalPrice)}</span>
                </div>
                {hasDiscount && (
                  <div className="line save">
                    <span>
                      Discount <span className="badge">{round2(c.discountPct)}% OFF</span>
                    </span>
                    <span>-{m(c.discountAmount)}</span>
                  </div>
                )}
                <div className="final">
                  <div className="muted">Final unit price</div>
                  <div className="big">{m(c.finalPrice)}</div>
                </div>
                <div className="total">
                  <div>
                    <div className="muted">Grand total × {res!.quantity.toLocaleString("en-US")}</div>
                    {hasDiscount && <div className="you-save">You save {m(c.grandDiscount)}</div>}
                  </div>
                  <div className="big2">{m(c.grandTotal)}</div>
                </div>
              </>
            )}
            <div className="actions">
              <button className="btn" disabled={saving || !c} onClick={() => saveQuote(false)}>Save quote</button>
              <button className="btn primary" disabled={saving || !c} onClick={() => saveQuote(true)}>Save &amp; download PDF</button>
            </div>
          </div>

          {admin && res?.admin && (
            <div className={`card margin ${res.admin.lowProfit ? "low" : ""}`}>
              <div className="quote-head">
                <h2>Internal margin</h2>
                <span className="pill dark">Admin only</span>
              </div>
              {res.admin.lowProfit && (
                <div className="danger">Profit margin is below the {res.admin.minProfitMarginPct}% floor.</div>
              )}
              <div className="line"><span>Sand paper</span><span>{m(res.admin.breakdown.sandpaperCost)}</span></div>
              <div className="line"><span>Tape ({round2(res.admin.breakdown.tapeLengthCm)} cm)</span><span>{m(res.admin.breakdown.tapeCost)}</span></div>
              <div className="line"><span>Manufacturer base</span><span>{m(res.admin.breakdown.mfgBase)}</span></div>
              <div className="line sub"><span>Materials + mfg base</span><span>{m(res.admin.breakdown.materialsAndMfg)}</span></div>
              <div className="line"><span>Labor</span><span>{m(res.admin.breakdown.laborCost)}</span></div>
              {res.admin.breakdown.overheadLines.map((o, i) => (
                <div className="line" key={i}><span>{o.name}</span><span>{m(o.amount)}</span></div>
              ))}
              <div className="line sub"><span>Labor + overheads</span><span>{m(res.admin.breakdown.laborAndOverheads)}</span></div>
              <div className="line strong"><span>True unit production cost</span><span>{m(res.admin.breakdown.unitCost)}</span></div>
              <div className="line"><span>Markup</span><span>{res.admin.multiplier}×</span></div>
              <div className="line strong profit">
                <span>Net profit / unit ({round2(res.admin.breakdown.actualMultiple)}× actual)</span>
                <span>{m(res.admin.breakdown.netProfit)}</span>
              </div>
              <div className="line"><span>Profit margin</span><span>{round2(res.admin.breakdown.marginPct).toFixed(1)}%</span></div>
              <div className="line sub"><span>Batch cost / profit</span><span>{m(res.admin.breakdown.grandCost)} / {m(res.admin.breakdown.grandProfit)}</span></div>
            </div>
          )}
        </section>
      </main>

      <AdminDrawer
        open={drawerOpen}
        admin={admin}
        onClose={() => setDrawerOpen(false)}
        onAdminChange={onAdminChange}
        onSaved={onSettingsSaved}
      />
      {historyOpen && <QuoteHistory admin={admin} currencies={settings.currencies} onClose={() => setHistoryOpen(false)} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
