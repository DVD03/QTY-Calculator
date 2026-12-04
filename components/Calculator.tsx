"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
  const [customerName, setCustomerName] = useState("");
  const [projectRef, setProjectRef] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");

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
    try {
      const saved = localStorage.getItem(STORE_KEY);
      if (saved) setF({ ...DEFAULTS, ...JSON.parse(saved) });
    } catch {}
  }, [loadSettings]);

  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(f)); } catch {}
  }, [f]);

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
      const q = await api("/api/quotes", { body: { mode: "simple", inputs, currency, customerName, projectRef } });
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
            <h2>One item manufacturing cost</h2>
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
            <div className="result-box">
              <div className="muted small">One item manufacture cost</div>
              <div className="big3">{r.itemCountMissing ? "—" : mb(r.mfgCost)}</div>
              <div className="formula">(Base cost + Labour per day) ÷ Item count</div>
              {r.itemCountMissing && <div className="warn">Enter the item count to work this out.</div>}
            </div>
          </section>

          <section className="card">
            <h2>Item size</h2>
            <div className="size-row">
              <label>
                Height ({f.unit})
                <input type="number" min="0" step="any" inputMode="decimal" value={f.height} onChange={(e) => set("height", e.target.value)} />
              </label>
              <div className="field">
                <span className="label">Unit</span>
                <div className="seg three">
                  {(["mm", "cm", "m"] as Unit[]).map((u) => (
                    <button key={u} className={f.unit === u ? "on" : ""} onClick={() => changeUnit(u)}>{u}</button>
                  ))}
                </div>
              </div>
              <label>
                Length ({f.unit})
                <input type="number" min="0" step="any" inputMode="decimal" value={f.length} onChange={(e) => set("length", e.target.value)} />
              </label>
            </div>
            <div className="area-badge">
              Area: <b>{round(r.areaSqm, 4).toLocaleString("en-US")} m²</b>
              <span className="muted"> · Sand paper {mb(r.sandpaperCost)} · Tape {mb(r.tapeCost)}</span>
            </div>
          </section>

          <section className="card">
            <h2>Pricing</h2>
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
            <p className="muted small">Cost per item = materials (sand paper + tape) + one item manufacture cost.</p>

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
            <div className="line"><span>Materials (sand paper + tape)</span><span>{m(r.materialCost)}</span></div>
            <div className="line"><span>One item manufacture cost</span><span>{m(r.mfgCost)}</span></div>
            <div className="line strong"><span>Cost per item</span><span>{m(r.unitCost)}</span></div>
            <div className="line"><span>× {round(r.input.multiplier, 4)}</span><span>{m(r.afterMultiplier)}</span></div>
            <div className="line"><span>+ {round(r.input.markupPct, 4)}%</span><span>{m(r.markupAmount)}</span></div>
            <div className="line">
              <span>Price</span>
              <span className={hasDiscount ? "strike" : ""}>{m(r.originalPrice)}</span>
            </div>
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
              <div className="row2">
                <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer name" />
                <input value={projectRef} onChange={(e) => setProjectRef(e.target.value)} placeholder="Project ref (optional)" />
              </div>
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
