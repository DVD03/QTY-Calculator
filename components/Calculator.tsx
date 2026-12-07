"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { formatMoney, round2 } from "@/lib/calc";
import { simpleCalculate } from "@/lib/simpleCalc";
import type { PublicSettings } from "@/lib/settings";
import type { SupplierView } from "@/models/Supplier";
import AdminDrawer from "./AdminDrawer";
import Icon from "./Icon";
import QuoteHistory from "./QuoteHistory";
import CustomerFields from "./CustomerFields";
import SendDialog from "./SendDialog";
import { canShareFiles, sendQuote } from "@/lib/sendQuote";
import { downloadQuotePdf } from "@/lib/pdf";
import { joinPhone } from "@/lib/countries";
import { LANGS, LANG_KEY, LangContext, isLang, makeT, type Lang } from "@/lib/i18n";

type Unit = "mm" | "cm" | "m";
const TO_CM: Record<Unit, number> = { mm: 0.1, cm: 1, m: 100 };
const STORE_KEY = "glx-main-inputs-v1";
const BRAND = "Italanka Abrasive";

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
  supplierId: "",
  productId: "",
  supDiscType: "pct" as "pct" | "amount",
  supDiscValue: "",
  customerName: "",
  customerIso: "IT",
  customerPhone: "",
  discountOn: false,
  discountType: "pct" as "pct" | "amount",
  discountValue: "",
};
type Form = typeof DEFAULTS;

export default function Calculator() {
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [loadError, setLoadError] = useState("");
  const [admin, setAdmin] = useState(true);
  const [sendOpen, setSendOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [currency, setCurrency] = useState("");
  const [f, setF] = useState<Form>(DEFAULTS);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [showMfg, setShowMfg] = useState(false);
  const [showAdv, setShowAdv] = useState(false);
  const [suppliers, setSuppliers] = useState<SupplierView[]>([]);
  const [draftReady, setDraftReady] = useState(false);
  const [quoting, setQuoting] = useState(false);
  const savedCurrency = useRef("");
  const [lang, setLang] = useState<Lang>("en");
  const t = useMemo(() => makeT(lang), [lang]);
  const ctx = useMemo(() => ({ lang, t }), [lang, t]);

  // Language choice is remembered on this device
  useEffect(() => {
    try { const l = localStorage.getItem(LANG_KEY); if (isLang(l)) setLang(l); } catch {}
  }, []);
  const changeLang = (l: Lang) => {
    setLang(l);
    try { localStorage.setItem(LANG_KEY, l); } catch {}
  };
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const loadSuppliers = useCallback(() => {
    api<SupplierView[]>("/api/suppliers").then(setSuppliers).catch(() => {});
  }, []);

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
    loadSuppliers();
    api<{ admin: boolean }>("/api/admin/status").then((r) => setAdmin(r.admin)).catch(() => {});
    // Restore the draft from the last visit (form values, currency, open sections)
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (saved) {
        const { _currency, _showMfg, _showBreakdown, _showAdv, ...form } = saved;
        setF({ ...DEFAULTS, ...form });
        if (_currency) savedCurrency.current = _currency;
        if (typeof _showMfg === "boolean") setShowMfg(_showMfg);
        if (typeof _showAdv === "boolean") setShowAdv(_showAdv);
        if (typeof _showBreakdown === "boolean") setShowBreakdown(_showBreakdown);
      }
    } catch {}
    setDraftReady(true);
  }, [loadSettings]);

  // Autosave the draft on every change (only after it has been restored, so defaults never overwrite it)
  useEffect(() => {
    if (!draftReady) return;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ ...f, _currency: currency, _showMfg: showMfg, _showBreakdown: showBreakdown, _showAdv: showAdv }));
    } catch {}
  }, [draftReady, f, currency, showMfg, showBreakdown, showAdv]);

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

  const selSupplier = suppliers.find((x) => x.id === f.supplierId);
  const selProduct = selSupplier?.products.find((x) => x.id === f.productId);
  // Picking a product fills in its gross price (still editable afterwards). Products with no price yet keep the typed one.
  const pickProduct = (id: string) => {
    const pr = selSupplier?.products.find((x) => x.id === id);
    setF((p) => ({ ...p, productId: id, sandpaperRate: pr && pr.grossPrice > 0 ? String(pr.grossPrice) : p.sandpaperRate }));
  };

  const cur = settings?.currencies.find((c) => c.code === currency);
  const fx = !cur || cur.code === settings?.baseCurrency ? 1 : cur.rate;
  const sym = cur?.symbol ?? "€";
  const base = settings?.baseCurrency ?? "EUR";
  const baseSym = settings?.currencies.find((c) => c.code === base)?.symbol ?? "€";

  // Sandpaper cost per m² = producer's gross price minus the producer's discount to us
  const gross = num(f.sandpaperRate);
  const supDisc = Math.min(gross, f.supDiscType === "pct" ? gross * Math.min(num(f.supDiscValue), 100) / 100 : num(f.supDiscValue));
  const netRate = Math.max(0, gross - supDisc);

  const inputs = useMemo(() => ({
    sandpaperRate: netRate,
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
  }), [f, fx, netRate]);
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

  // Save the calculation (with the customer from Advanced option) as a quotation in the system.
  const postQuote = () => api("/api/quotes", { body: {
    mode: "simple", inputs, currency,
    supplierName: selSupplier?.name || "", productName: selProduct?.name || "",
    grossPrice: gross, supplierDiscountType: f.supDiscType, supplierDiscountValue: num(f.supDiscValue),
    customerName: f.customerName.trim(), customerPhone: "", quantity: 1,
  } });

  const saveQuote = async () => {
    setSaving(true);
    try {
      const q = await postQuote();
      flash(t("Saved {n}", { n: q.quoteNumber }));
    } catch (e: any) {
      flash(e.message);
    } finally {
      setSaving(false);
    }
  };

  // Download: saves it too, then downloads the calculation sheet PDF straight away (no popup)
  const downloadSheet = async () => {
    setQuoting(true);
    try {
      const q = await postQuote();
      await downloadQuotePdf(q, lang);
      flash(t("Saved {n}", { n: q.quoteNumber }));
    } catch (e: any) {
      flash(e.message);
    } finally {
      setQuoting(false);
    }
  };

  // WhatsApp: saves it, then opens the WhatsApp chat of the chosen number (owner by default)
  const sendWhatsApp = async (number: string, win: Window | null) => {
    const q = await postQuote();
    await sendQuote("whatsapp", { ...q, customerPhone: number }, lang, win);
    flash(t("Saved {n}", { n: q.quoteNumber }));
  };

  // Share: saves it, then opens the phone's share menu with the PDF. Where the browser can't
  // share files (computer, or app not on https), the WhatsApp number picker opens instead.
  const shareSheet = async () => {
    if (!canShareFiles()) { setSendOpen(true); return; }
    setQuoting(true);
    try {
      const q = await postQuote();
      await sendQuote("share", q, lang);
      flash(t("Saved {n}", { n: q.quoteNumber }));
    } catch (e: any) {
      flash(e.message);
    } finally {
      setQuoting(false);
    }
  };

  if (loadError)
    return (
      <div className="center-msg">
        <h2>{t("Can't load settings")}</h2>
        <p>{loadError}</p>
        <p className="muted">{t("Check MONGODB_URI in .env.local and that this computer's IP is allowed in MongoDB Atlas Network Access.")}</p>
        <button className="btn" onClick={loadSettings}>{t("Retry")}</button>
      </div>
    );
  if (!settings) return <div className="center-msg muted">{t("Loading…")}</div>;

  const hasDiscount = r.discountAmount > 0.000001;

  return (
    <LangContext.Provider value={ctx}>
    <div className="app">
      <header className="topbar">
        <div className="brand">
          {/* logo.png already contains the company name */}
          <img src="/logo.png" alt={BRAND} className="brand-logo" />
          <div className="brand-sub">{t("Pricing Calculator")}</div>
        </div>
        <div className="topbar-actions">
          <select className="lang-select" value={lang} onChange={(e) => changeLang(e.target.value as Lang)} aria-label={t("Language")} title={t("Language")}>
            {LANGS.map((l) => <option key={l.code} value={l.code}>{l.code.toUpperCase()}</option>)}
          </select>
          <select className="currency-select" value={currency} onChange={(e) => { if (f.discountType === "amount") set("discountValue", ""); setCurrency(e.target.value); }} aria-label={t("Currency")}>
            {settings.currencies.map((x) => (
              <option key={x.code} value={x.code}>{x.code} {x.symbol.trim()}</option>
            ))}
          </select>
          <button className="btn ghost" onClick={() => setHistoryOpen(true)}>
            <span className="hide-xs">{t("Saved quotes")}</span><span className="show-xs">{t("Quotes")}</span>
          </button>
          <button className="btn ghost" onClick={() => setDrawerOpen(true)}>
            <span className="hide-xs">{t("Advanced Settings")}</span><span className="show-xs">{t("Settings")}</span>
          </button>
        </div>
      </header>

      <main className="grid">
        <div className="left-col">
          <section className="card">
            <button className="collapse-head" onClick={() => setShowAdv((v) => !v)} aria-expanded={showAdv}>
              <h2>{t("Advanced option")}</h2>
              <span className="adv-summary">
                {!showAdv && [selSupplier ? `${selSupplier.name}${selProduct ? " · " + selProduct.name : ""}` : "", f.customerName.trim()].filter(Boolean).join(" · ")}
                <span className="chev">{showAdv ? "▲" : "▼"}</span>
              </span>
            </button>
            {showAdv && (
              <div className="collapse-body">
                <div className="row2">
                  <label>
                    {t("Producer")}
                    <select value={f.supplierId} onChange={(e) => setF((p) => ({ ...p, supplierId: e.target.value, productId: "" }))}>
                      <option value="">{t("Select producer")}</option>
                      {suppliers.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
                    </select>
                  </label>
                  <label>
                    {t("Product")}
                    <select value={f.productId} disabled={!selSupplier} onChange={(e) => pickProduct(e.target.value)}>
                      <option value="">{selSupplier ? t("Select product") : t("Select a producer first")}</option>
                      {selSupplier?.products.map((pr) => <option key={pr.id} value={pr.id}>{pr.name}</option>)}
                    </select>
                  </label>
                </div>
                <div className="row2">
                  <label>
                    {t("Gross price")} ({base} / m²)
                    <input type="number" min="0" step="any" inputMode="decimal" value={f.sandpaperRate} onChange={(e) => set("sandpaperRate", e.target.value)} />
                  </label>
                  <div className="field">
                    <span className="label">{t("Discount for Abrasive Lombarda")}</span>
                    <div className="discount-row">
                      <div className="seg">
                        <button className={f.supDiscType === "pct" ? "on" : ""} onClick={() => setF((p) => ({ ...p, supDiscType: "pct", supDiscValue: "" }))}>%</button>
                        <button className={f.supDiscType === "amount" ? "on" : ""} onClick={() => setF((p) => ({ ...p, supDiscType: "amount", supDiscValue: "" }))}>{baseSym.trim() || base}/m²</button>
                      </div>
                      <input type="number" min="0" step="any" inputMode="decimal" value={f.supDiscValue}
                        placeholder={f.supDiscType === "pct" ? "%" : t("amount")}
                        onChange={(e) => set("supDiscValue", e.target.value)} aria-label={t("Discount for Abrasive Lombarda")} />
                    </div>
                  </div>
                </div>
                <div className="net-cost">
                  <span>{t("Sandpaper cost")} = {t("Gross price")}{supDisc > 0 ? ` − ${t("discount")}` : ""}</span>
                  <b>{mb(netRate)} / m²</b>
                </div>
                <div className="adv-sub">{t("Customer")}</div>
                <CustomerFields value={f} onChange={(patch) => setF((p) => ({ ...p, ...patch }))} />
                {suppliers.length === 0 && <div className="tiny muted">{t("No producers yet. Add them in Advanced Settings → Producers.")}</div>}
              </div>
            )}
          </section>

          <section className="card">
            <h2>{t("Material rates")}</h2>
            <div className="row2">
              <label>
                {t("Tape cost")} ({base} / cm)
                <input type="number" min="0" step="any" inputMode="decimal" value={f.tapeRate} onChange={(e) => set("tapeRate", e.target.value)} />
              </label>
              <div className="field">
                <span className="label">{t("Sandpaper cost")}</span>
                <button className="link-value" onClick={() => setShowAdv(true)}>{mb(netRate)} / m²</button>
              </div>
            </div>
            <div className="sel-product">
              <div><span className="muted">{t("Producer")}</span><b>{selSupplier?.name || "—"}</b></div>
              <div><span className="muted">{t("Product")}</span><b>{selProduct?.name || "—"}</b></div>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>{t("Item size")}</h2>
              <select className="unit-mini" value={f.unit} onChange={(e) => changeUnit(e.target.value as Unit)} aria-label={t("Unit")}>
                <option value="mm">mm</option>
                <option value="cm">cm</option>
                <option value="m">m</option>
              </select>
            </div>
            <div className="row2">
              <label>
                {t("Height")} ({f.unit})
                <input type="number" min="0" step="any" inputMode="decimal" value={f.height} onChange={(e) => set("height", e.target.value)} />
              </label>
              <label>
                {t("Length")} ({f.unit})
                <input type="number" min="0" step="any" inputMode="decimal" value={f.length} onChange={(e) => set("length", e.target.value)} />
              </label>
            </div>
          </section>

          <section className="card">
            <button className="result-box mfg-toggle" onClick={() => setShowMfg((v) => !v)} aria-expanded={showMfg}>
              <div>
                <div className="rb-title">{t("One item manufacture cost")}</div>
                {r.itemCountMissing && <div className="formula">{t("Enter the item count")}</div>}
              </div>
              <div className="mfg-right">
                <span className="big3">{r.itemCountMissing ? "—" : mb(r.mfgCost)}</span>
                <span className="chev">{showMfg ? "▲" : "▼"}</span>
              </div>
            </button>
            {showMfg && (
              <div className="collapse-body">
                <div className="row2">
                  <label>
                    {t("Labour cost per day")} ({base})
                    <input type="number" min="0" step="any" inputMode="decimal" value={f.labourPerDay} onChange={(e) => set("labourPerDay", e.target.value)} placeholder="0" />
                  </label>
                  <label>
                    {t("Item count (per day)")}
                    <input type="number" min="0" step="1" inputMode="numeric" value={f.itemCount} onChange={(e) => set("itemCount", e.target.value)} placeholder="0" />
                  </label>
                </div>
                <label>
                  {t("Base cost")} ({base})
                  <input type="number" min="0" step="any" inputMode="decimal" value={f.baseCost} onChange={(e) => set("baseCost", e.target.value)} placeholder="0" />
                </label>
              </div>
            )}
          </section>

          <section className="card">
            <h2>{t("Pricing formula")}</h2>
            <div className="price-formula">
              <span className="pf-label">{t("Cost per item")}<br /><b>{mb(r.unitCost)}</b></span>
              <span className="op">×</span>
              <div className="affix pf-input">
                <input type="number" min="0" step="any" inputMode="decimal" value={f.multiplier} onChange={(e) => set("multiplier", e.target.value)} aria-label={t("Multiplier")} />
              </div>
              <span className="op">+</span>
              <div className="affix pf-input">
                <input type="number" step="any" inputMode="decimal" value={f.markupPct} onChange={(e) => set("markupPct", e.target.value)} aria-label={t("Percent")} />
                <span>%</span>
              </div>
            </div>

            <label className="check">
              <input type="checkbox" checked={f.discountOn} onChange={(e) => set("discountOn", e.target.checked)} />
              {t("Give a discount")}
            </label>
            {f.discountOn && (
              <div className="discount-row">
                <div className="seg">
                  <button className={f.discountType === "pct" ? "on" : ""} onClick={() => setF((p) => ({ ...p, discountType: "pct", discountValue: "" }))}>%</button>
                  <button className={f.discountType === "amount" ? "on" : ""} onClick={() => setF((p) => ({ ...p, discountType: "amount", discountValue: "" }))}>{sym.trim() || currency}</button>
                </div>
                <input type="number" min="0" step="any" inputMode="decimal" value={f.discountValue}
                  placeholder={f.discountType === "pct" ? t("Discount %") : t("Discount amount")}
                  onChange={(e) => set("discountValue", e.target.value)} />
              </div>
            )}
          </section>
        </div>

        <section className="right">
          <div className="card quote sticky">
            <div className="quote-head">
              <div className="title-with-toggle">
                <h2>{t("Pricing")}</h2>
                <button className="breakdown-toggle" onClick={() => setShowBreakdown((v) => !v)} aria-expanded={showBreakdown}>
                  {showBreakdown ? t("Hide breakdown ▲") : t("Show breakdown ▼")}
                </button>
              </div>
              <span className="pill">{currency}</span>
            </div>
            {selSupplier && (
              <div className="sel-product-line">
                {selSupplier.name}{selProduct ? " · " + selProduct.name : ""}
              </div>
            )}
            {showBreakdown && (
              <div className="breakdown">
                <div className="line"><span>{t("Sandpaper cost")}</span><span>{m(r.sandpaperCost)}</span></div>
                <div className="line"><span>{t("Tape cost")}</span><span>{m(r.tapeCost)}</span></div>
                <div className="line"><span>{t("One item manufacture cost")}</span><span>{m(r.mfgCost)}</span></div>
                <div className="line highlight"><span>{t("Cost per item")}</span><span>{m(r.unitCost)}</span></div>
                <div className="line"><span>× {round(r.input.multiplier, 4)}</span><span>{m(r.afterMultiplier)}</span></div>
                <div className="line"><span>+ {round(r.input.markupPct, 4)}%</span><span>{m(r.markupAmount)}</span></div>
                <div className="line">
                  <span>{t("Price")}</span>
                  <span className={hasDiscount ? "strike" : ""}>{m(r.originalPrice)}</span>
                </div>
                {hasDiscount && (
                  <div className="line save">
                    <span>{t("Discount")} <span className="badge">{round2(r.discountPct)}% {t("OFF")}</span></span>
                    <span>-{m(r.discountAmount)}</span>
                  </div>
                )}
              </div>
            )}
            <div className="final">
              <div className="muted">{t("Final price per item")}</div>
              <div className="big">{m(r.finalPrice)}</div>
              {hasDiscount && <div className="you-save">{t("You save {v}", { v: m(r.discountAmount) })}</div>}
            </div>
            <div className={`line ${r.netProfit < 0 ? "loss" : "profit-light"}`}>
              <span>{t("Profit per item")} ({round(r.marginPct, 1)}%)</span>
              <span>{m(r.netProfit)}</span>
            </div>

            <div className="save-box">
              <div className="actions quote-actions main3">
                <button className="btn act act-save" disabled={saving} onClick={saveQuote}><Icon name="save" size={22} />{t("Save calculation")}</button>
                <button className="btn act act-pdf" disabled={quoting} onClick={downloadSheet}><Icon name="pdf" />{quoting ? t("Please wait…") : t("Download PDF")}</button>
                <button className="btn act act-wa" disabled={quoting} onClick={() => setSendOpen(true)}><Icon name="wa" />WhatsApp</button>
                <button className="btn act act-share" disabled={quoting} onClick={shareSheet}><Icon name="share" />{t("Share")}</button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <AdminDrawer open={drawerOpen} admin={admin} onClose={() => setDrawerOpen(false)} onAdminChange={setAdmin} onSaved={() => { loadSettings(); loadSuppliers(); }} />
      {historyOpen && <QuoteHistory admin={admin} currencies={settings.currencies} onClose={() => setHistoryOpen(false)} />}
      {sendOpen && <SendDialog onClose={() => setSendOpen(false)} onSend={sendWhatsApp} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
    </LangContext.Provider>
  );
}

function round(v: number, dp = 2) {
  const k = 10 ** dp;
  return Math.round((v + Number.EPSILON) * k) / k;
}
