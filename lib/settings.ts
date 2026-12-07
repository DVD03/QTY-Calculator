import { companyWithDefaults } from "./company";
import { dbConnect } from "./db";
import { SystemSettings } from "@/models/SystemSettings";
import { hashPin } from "./auth";
import type { CostSettings } from "./calc";

export const DEFAULT_CURRENCIES = [
  { code: "EUR", symbol: "€", rate: 1, locked: true, active: true },
  { code: "LKR", symbol: "Rs. ", rate: 320, locked: true, active: true },
  { code: "USD", symbol: "$", rate: 1.08, locked: true, active: true },
  { code: "GBP", symbol: "£", rate: 0.85, locked: true, active: false },
];

export interface Settings {
  baseCurrency: string;
  currencies: { code: string; symbol: string; rate: number; locked: boolean; active: boolean }[];
  sandpaperRate: number;
  tapeRate: number;
  tapeMode: "height" | "perimeter";
  mfgBase: number;
  laborCost: number;
  laborMode: "perItem" | "perSqm";
  overheads: { name: string; amount: number; mode: "perItem" | "perSqm" }[];
  defaultMultiplier: number;
  tiers: { name: string; multiplier: number }[];
  tiersEnabled: boolean;
  maxDiscountPct: number;
  minProfitMarginPct: number;
  company: {
    name: string; address: string; phone: string; email: string; vat: string; logoDataUrl: string; quoteFooter: string;
  };
  updatedAt?: string;
}

/** Load the single settings document, creating it with defaults on first run. */
export async function getSettingsDoc() {
  await dbConnect();
  let doc = await SystemSettings.findOne({ key: "main" });
  if (!doc) {
    doc = await SystemSettings.create({
      key: "main",
      currencies: DEFAULT_CURRENCIES,
      overheads: [{ name: "Packaging", amount: 1, mode: "perItem" }],
      tiers: [
        { name: "Standard", multiplier: 3 },
        { name: "Wholesale", multiplier: 2.2 },
      ],
      adminPinHash: hashPin(process.env.ADMIN_DEFAULT_PIN || "1234"),
    });
  }
  // One-time fill of the business-card company details where the old placeholders are still saved
  const co = doc.company || {};
  const filled = companyWithDefaults(co);
  const keys = ["name", "address", "phone", "email"] as const;
  if (!doc.companyFilled) {
    for (const k of keys) doc.set(`company.${k}`, filled[k]);
    doc.set("companyFilled", true);
    await doc.save();
  }
  return doc;
}

export function toPlain(doc: any): Settings {
  const o = doc.toObject ? doc.toObject() : doc;
  return {
    baseCurrency: o.baseCurrency,
    currencies: (o.currencies || []).map((c: any) => ({
      code: c.code, symbol: c.symbol, rate: c.rate, locked: !!c.locked, active: c.active !== false,
    })),
    sandpaperRate: o.sandpaperRate,
    tapeRate: o.tapeRate,
    tapeMode: o.tapeMode,
    mfgBase: o.mfgBase,
    laborCost: o.laborCost,
    laborMode: o.laborMode,
    overheads: (o.overheads || []).map((x: any) => ({ name: x.name, amount: x.amount, mode: x.mode })),
    defaultMultiplier: o.defaultMultiplier,
    tiers: (o.tiers || []).map((t: any) => ({ name: t.name, multiplier: t.multiplier })),
    tiersEnabled: !!o.tiersEnabled,
    maxDiscountPct: o.maxDiscountPct,
    minProfitMarginPct: o.minProfitMarginPct,
    company: { ...o.company },
    updatedAt: o.updatedAt ? new Date(o.updatedAt).toISOString() : undefined,
  };
}

export function toCost(s: Settings): CostSettings {
  return {
    sandpaperRate: s.sandpaperRate,
    tapeRate: s.tapeRate,
    tapeMode: s.tapeMode,
    mfgBase: s.mfgBase,
    laborCost: s.laborCost,
    laborMode: s.laborMode,
    overheads: s.overheads,
  };
}

/** What the customer screen may see: no costs, no margins, no PIN. */
export function publicSettings(s: Settings) {
  return {
    baseCurrency: s.baseCurrency,
    currencies: s.currencies.filter((c) => c.active || c.code === s.baseCurrency),
    // Multipliers are internal: the customer screen only gets tier names.
    tiers: s.tiersEnabled ? s.tiers.map((t) => t.name) : [],
    maxDiscountPct: s.maxDiscountPct,
    company: s.company,
  };
}
export type PublicSettings = ReturnType<typeof publicSettings>;
