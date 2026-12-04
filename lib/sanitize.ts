import type { Settings } from "./settings";

const n = (v: unknown, min = 0, max = 1e12) => {
  const x = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : min;
};
const str = (v: unknown, max = 500) => String(v ?? "").slice(0, max);
const mode = (v: unknown): "perItem" | "perSqm" => (v === "perSqm" ? "perSqm" : "perItem");

/** Clean admin input. Unknown keys are dropped. */
export function sanitizeSettings(b: any, current: Settings): Settings {
  const currencies = (Array.isArray(b.currencies) ? b.currencies : current.currencies)
    .map((c: any) => ({
      code: str(c.code, 5).toUpperCase().replace(/[^A-Z]/g, ""),
      symbol: str(c.symbol, 6),
      rate: n(c.rate, 0),
      locked: !!c.locked,
      active: c.active !== false,
    }))
    .filter((c: any) => c.code.length === 3);
  // de-duplicate currency codes
  const seen = new Set<string>();
  const uniq = currencies.filter((c: any) => (seen.has(c.code) ? false : (seen.add(c.code), true)));

  const baseCurrency = str(b.baseCurrency ?? current.baseCurrency, 3).toUpperCase();
  return {
    baseCurrency: uniq.some((c: any) => c.code === baseCurrency) ? baseCurrency : current.baseCurrency,
    currencies: uniq,
    sandpaperRate: n(b.sandpaperRate),
    tapeRate: n(b.tapeRate),
    tapeMode: b.tapeMode === "perimeter" ? "perimeter" : "height",
    mfgBase: n(b.mfgBase),
    laborCost: n(b.laborCost),
    laborMode: mode(b.laborMode),
    overheads: (Array.isArray(b.overheads) ? b.overheads : [])
      .map((o: any) => ({ name: str(o.name, 80) || "Cost", amount: n(o.amount), mode: mode(o.mode) }))
      .slice(0, 50),
    defaultMultiplier: n(b.defaultMultiplier, 0.01, 100),
    tiers: (Array.isArray(b.tiers) ? b.tiers : [])
      .map((t: any) => ({ name: str(t.name, 40) || "Tier", multiplier: n(t.multiplier, 0.01, 100) }))
      .slice(0, 20),
    tiersEnabled: !!b.tiersEnabled,
    maxDiscountPct: n(b.maxDiscountPct, 0, 100),
    minProfitMarginPct: n(b.minProfitMarginPct, -100, 100),
    company: {
      name: str(b.company?.name, 120),
      address: str(b.company?.address, 300),
      phone: str(b.company?.phone, 60),
      email: str(b.company?.email, 120),
      vat: str(b.company?.vat, 60),
      logoDataUrl: /^data:image\/(png|jpeg);base64,/.test(b.company?.logoDataUrl || "")
        ? str(b.company.logoDataUrl, 400_000)
        : "",
      quoteFooter: str(b.company?.quoteFooter, 500),
    },
  };
}

/**
 * When the base currency changes, convert every exchange rate and every stored
 * cost into the new base so prices stay the same.
 */
export function rebase(s: Settings, oldBase: string): Settings {
  if (s.baseCurrency === oldBase) return s;
  const newBaseInOld = s.currencies.find((c) => c.code === s.baseCurrency)?.rate || 1;
  // Costs: €1 becomes Rs.320 when switching EUR -> LKR, so multiply by the new base's old rate.
  // Exchange rates: everything is now "per 1 new base", so divide by it.
  const k = newBaseInOld;
  const r = (x: number) => Math.round(x * 1e6) / 1e6;
  return {
    ...s,
    currencies: s.currencies.map((c) => ({ ...c, rate: c.code === s.baseCurrency ? 1 : Number((c.rate / k).toPrecision(10)) })),
    sandpaperRate: r(s.sandpaperRate * k),
    tapeRate: r(s.tapeRate * k),
    mfgBase: r(s.mfgBase * k),
    laborCost: r(s.laborCost * k),
    overheads: s.overheads.map((o) => ({ ...o, amount: r(o.amount * k) })),
  };
}

/** Flat list of changed fields for the audit log. */
export function diffSettings(a: Settings, b: Settings) {
  const out: { field: string; oldValue: unknown; newValue: unknown }[] = [];
  const keys = Object.keys(b) as (keyof Settings)[];
  for (const key of keys) {
    if (key === "updatedAt") continue;
    if (key === "company") {
      for (const ck of Object.keys(b.company) as (keyof Settings["company"])[]) {
        if (a.company?.[ck] !== b.company[ck])
          out.push({ field: `company.${ck}`, oldValue: ck === "logoDataUrl" ? "(logo)" : a.company?.[ck], newValue: ck === "logoDataUrl" ? "(logo)" : b.company[ck] });
      }
      continue;
    }
    if (JSON.stringify(a[key]) !== JSON.stringify(b[key])) out.push({ field: key, oldValue: a[key], newValue: b[key] });
  }
  return out;
}
