"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { formatMoney, round2 } from "@/lib/calc";
import { simpleCalculate } from "@/lib/simpleCalc";
import type { PublicSettings } from "@/lib/settings";
import AdminDrawer from "./AdminDrawer";
import QuoteHistory from "./QuoteHistory";

type Unit = "mm" | "cm" | "m";
const TO_CM: Record<Unit, number> = { mm: 0.1, cm: 1, m: 100 };
const STORE_KEY = "glx-main-inputs-v1";

const DEFAULTS = {
  sandpaperRate: "20",
  tapeRate: "0.5",
  labourPerDay: "",
  itemCount: "",
  baseCost: "",
  height: "300",
  length: "2000",
  unit: "mm" as Unit,
  multiplier: "3",
  markupPct: "0",
  discountOn: false,
  discountType: "pct" as "pct" | "amount",
  discountValue: "",
};
type Form = typeof DEFAULTS;

export default function Calculator() {
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [loadError, setLoadError] = useState("");
  const [admin, setAdmin] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [currency, setCurrency] = useState("");
  const [f, setF] = useState<Form>(DEFAULTS);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [showMfg, setShowMfg] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const savedCurrency = useRef("");

  const loadSettings = useCallback(async () => {
    try {
      const s = await api<PublicSettings>("/api/settings");
      setSettings(s);
      setCurrency((c) => {
        const want = c || savedCurrency.current;
        return want && s.currencies.some((x) => x.code === want) ? want : s.baseCurrency;
      });
      setLoadError("");
    } catch (e: any) {
      setLoadError(e.message);
    }
  }, []);

  useEffect(() => {
    loadSettings();
    api<{ admin: boolean }>("/api/admin/status").then((r) => setAdmin(r.admin)).catch(() => {});
    // Restore the draft from the last visit (form values, currency, open sections)
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (saved) {
        const { _currency, _showMfg, _showBreakdown, ...form } = saved;
        setF({ ...DEFAULTS, ...form });
        if (_currency) savedCurrency.current = _currency;
        if (typeof _showMfg === "boolean") setShowMfg(_showMfg);
        if (typeof _showBreakdown === "boolean") setShowBreakdown(_showBreakdown);
      }
    } catch {}
    setDraftReady(true);
  }, [loadSettings]);

  // Autosave the draft on every change (only after it has been restored, so defaults never overwrite it)
  useEffect(() => {
    if (!draftReady) return;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ ...f, _currency: currency, _showMfg: showMfg, _showBreakdown: showBreakdown }));
    } catch {}
  }, [draftReady, f, currency, showMfg, showBreakdown]);

  // Select the whole value when a field gets focus, so typing replaces it.
  useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement) && !(el instanceof HTMLTextAreaElement)) return;
      if (el instanceof HTMLInputElement && !["text", "number", "search", "tel", "email", "password", ""].includes(el.type)) return;
      // after the click's mouseup, which would otherwise clear the selection
      setTimeout(() => { if (document.activeElement === el) el.select(); }, 0);
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);

  // Ctrl + Shift + H opens the settings drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "h") { e.preventDefault(); setDrawerOpen((o) => !o); }
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));
  const num = (s: string) => parseFloat(s) || 0;

  const cur = settings?.currencies.find((c) => c.code === currency);
  const fx = !cur || cur.code === settings?.baseCurrency ? 1 : cur.rate;
  const sym = cur?.symbol ?? "€";
  const base = settings?.baseCurrency ?? "EUR";
  const baseSym = settings?.currencies.find((c) => c.code === base)?.symbol ?? "€";

  const inputs = useMemo(() => ({
    sandpaperRate: num(f.sandpaperRate),
    tapeRate: num(f.tapeRate),
    lengthCm: num(f.length) * TO_CM[f.unit],
    heightCm: num(f.height) * TO_CM[f.unit],
    tapeEdges: 1 as const,
    labourPerDay: num(f.labourPerDay),
    itemCount: num(f.itemCount),
    baseCost: num(f.baseCost),
    multiplier: num(f.multiplier),
    markupPct: num(f.markupPct),
    discountOn: f.discountOn,
    discountType: f.discountType,
    // a fixed discount is typed in the selected currency; the formula works in the base currency
    discountValue: f.discountType === "amount" ? num(f.discountValue) / fx : num(f.discountValue),
  }), [f, fx]);
  const r = useMemo(() => simpleCalculate(inputs), [inputs]);

  const m = (v: number) => formatMoney(v * fx, sym);
  const mb = (v: number) => formatMoney(v, baseSym);

  const changeUnit = (u: Unit) => {
    // keep the same physical size when switching units
    const k = TO_CM[f.unit] / TO_CM[u];
    const conv = (s: string) => (s === "" ? "" : String(round(num(s) * k, 4)));
    setF((p) => ({ ...p, unit: u, height: conv(p.height), length: conv(p.length) }));
  };

  const flash = (msg: string) => { setToast(msg); setTimeout(() => setToast(""), 3500); };

  const saveQuote = async () => {
    setSaving(true);
    try {
      const q = await api("/api/quotes", { body: { mode: "simple", inputs, currency } });
      flash(`Saved ${q.quoteNumber}`);
    } catch (e: any) {
      flash(e.message);
    } finally {
      setSaving(false);
    }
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

  const company = settings.company;
  const hasDiscount = r.discountAmount > 0.000001;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          {company.logoDataUrl ? <img src={company.logoDataUrl} alt="" className="logo" /> : <div className="logo-mark">G</div>}
          <div>
            <div className="brand-name">{company.name || "GLX Calculator"}</div>
            <div className="brand-sub">Pricing Calculator</div>
          </div>
        </div>
        <div className="topbar-actions">
          <select className="currency-select" value={currency} onChange={(e) => { if (f.discountType === "amount") set("discountValue", ""); setCurrency(e.target.value); }} aria-label="Currency">
            {settings.currencies.map((x) => (
              <option key={x.code} value={x.code}>{x.code} {x.symbol.trim()}</option>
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
        <div className="left-col">
          <section className="card">
            <h2>Material rates</h2>
            <div className="row2">
              <label>
                Sand paper cost ({base} / m²)
                <input type="number" min="0" step="any" inputMode="decimal" value={f.sandpaperRate} onChange={(e) => set("sandpaperRate", e.target.value)} />
              </label>
              <label>
                Tape cost ({base} / cm)
                <input type="number" min="0" step="any" inputMode="decimal" value={f.tapeRate} onChange={(e) => set("tapeRate", e.target.value)} />
              </label>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Item size</h2>
              <select className="unit-mini" value={f.unit} onChange={(e) => changeUnit(e.target.value as Unit)} aria-label="Unit">
                <option value="mm">mm</option>
                <option value="cm">cm</option>
                <option value="m">m</option>
              </select>
            </div>
            <div className="row2">
              <label>
                Height ({f.unit})
                <input type="number" min="0" step="any" inputMode="decimal" value={f.height} onChange={(e) => set("height", e.target.value)} />
              </label>
              <label>
                Length ({f.unit})
                <input type="number" min="0" step="any" inputMode="decimal" value={f.length} onChange={(e) => set("length", e.target.value)} />
              </label>
            </div>
          </section>

          <section className="card">
            <button className="collapse-head" onClick={() => setShowMfg((v) => !v)} aria-expanded={showMfg}>
              <h2>One item manufacturing cost</h2>
              <span className="chev">{showMfg ? "▲" : "▼"}</span>
            </button>
            {showMfg && (
              <div className="collapse-body">
                <div className="row2">
                  <label>
                    Labour cost per day ({base})
                    <input type="number" min="0" step="any" inputMode="decimal" value={f.labourPerDay} onChange={(e) => set("labourPerDay", e.target.value)} placeholder="0" />
                  </label>
                  <label>
                    Item count (per day)
                    <input type="number" min="0" step="1" inputMode="numeric" value={f.itemCount} onChange={(e) => set("itemCount", e.target.value)} placeholder="0" />
                  </label>
                </div>
                <label>
                  Base cost ({base})
                  <input type="number" min="0" step="any" inputMode="decimal" value={f.baseCost} onChange={(e) => set("baseCost", e.target.value)} placeholder="0" />
                </label>
              </div>
            )}
            <div className="result-box">
              <div>
                <div className="rb-title">One item manufacture cost</div>
                {r.itemCountMissing && <div className="formula">Enter the item count</div>}
              </div>
              <div className="big3">{r.itemCountMissing ? "—" : mb(r.mfgCost)}</div>
            </div>
          </section>

          <section className="card">
            <h2>Pricing formula</h2>
            <div className="price-formula">
              <span className="pf-label">Cost per item<br /><b>{mb(r.unitCost)}</b></span>
              <span className="op">×</span>
              <div className="affix pf-input">
                <input type="number" min="0" step="any" inputMode="decimal" value={f.multiplier} onChange={(e) => set("multiplier", e.target.value)} aria-label="Multiplier" />
              </div>
              <span className="op">+</span>
              <div className="affix pf-input">
                <input type="number" step="any" inputMode="decimal" value={f.markupPct} onChange={(e) => set("markupPct", e.target.value)} aria-label="Percent" />
                <span>%</span>
              </div>
            </div>

            <label className="check">
              <input type="checkbox" checked={f.discountOn} onChange={(e) => set("discountOn", e.target.checked)} />
              Give a discount
            </label>
            {f.discountOn && (
              <div className="discount-row">
                <div className="seg">
                  <button className={f.discountType === "pct" ? "on" : ""} onClick={() => setF((p) => ({ ...p, discountType: "pct", discountValue: "" }))}>%</button>
                  <button className={f.discountType === "amount" ? "on" : ""} onClick={() => setF((p) => ({ ...p, discountType: "amount", discountValue: "" }))}>{sym.trim() || currency}</button>
                </div>
                <input type="number" min="0" step="any" inputMode="decimal" value={f.discountValue}
                  placeholder={f.discountType === "pct" ? "Discount %" : "Discount amount"}
                  onChange={(e) => set("discountValue", e.target.value)} />
              </div>
            )}
          </section>
        </div>

        <section className="right">
          <div className="card quote sticky">
            <div className="quote-head">
              <h2>Pricing</h2>
              <span className="pill">{currency}</span>
            </div>
            <button className="breakdown-toggle" onClick={() => setShowBreakdown((v) => !v)} aria-expanded={showBreakdown}>
              {showBreakdown ? "Hide breakdown ▲" : "Show breakdown ▼"}
            </button>
            {showBreakdown && (
              <div className="breakdown">
                <div className="line"><span>Sand paper cost</span><span>{m(r.sandpaperCost)}</span></div>
                <div className="line"><span>Tape cost</span><span>{m(r.tapeCost)}</span></div>
                <div className="line"><span>One item manufacture cost</span><span>{m(r.mfgCost)}</span></div>
                <div className="line highlight"><span>Cost per item</span><span>{m(r.unitCost)}</span></div>
                <div className="line"><span>× {round(r.input.multiplier, 4)}</span><span>{m(r.afterMultiplier)}</span></div>
                <div className="line"><span>+ {round(r.input.markupPct, 4)}%</span><span>{m(r.markupAmount)}</span></div>
                <div className="line">
                  <span>Price</span>
                  <span className={hasDiscount ? "strike" : ""}>{m(r.originalPrice)}</span>
                </div>
              </div>
            )}
            {hasDiscount && (
              <div className="line save">
                <span>Discount <span className="badge">{round2(r.discountPct)}% OFF</span></span>
                <span>-{m(r.discountAmount)}</span>
              </div>
            )}
            <div className="final">
              <div className="muted">Final price per item</div>
              <div className="big">{m(r.finalPrice)}</div>
              {hasDiscount && <div className="you-save">You save {m(r.discountAmount)}</div>}
            </div>
            <div className={`line ${r.netProfit < 0 ? "loss" : "profit-light"}`}>
              <span>Profit per item ({round(r.marginPct, 1)}%)</span>
              <span>{m(r.netProfit)}</span>
            </div>

            <div className="save-box">
              <div className="actions">
                <button className="btn primary" disabled={saving} onClick={saveQuote}>Save quote</button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <AdminDrawer open={drawerOpen} admin={admin} onClose={() => setDrawerOpen(false)} onAdminChange={setAdmin} onSaved={loadSettings} />
      {historyOpen && <QuoteHistory admin={admin} currencies={settings.currencies} onClose={() => setHistoryOpen(false)} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function round(v: number, dp = 2) {
  const k = 10 ** dp;
  return Math.round((v + Number.EPSILON) * k) / k;
}
