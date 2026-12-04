import { calculate, customerView, type CalcInput } from "./calc";
import { toCost, type Settings } from "./settings";

export interface QuoteRequest {
  lengthCm: number;
  heightCm: number;
  tapeEdges: 1 | 2;
  quantity: number;
  currency: string;
  tierName?: string;
  discountType: "pct" | "amount";
  discountValue: number; // % or per-unit amount in the SELECTED currency
}

export function resolveCurrency(s: Settings, code: string) {
  const c =
    s.currencies.find((x) => x.code === code && (x.active || x.code === s.baseCurrency)) ||
    s.currencies.find((x) => x.code === s.baseCurrency) || { code: s.baseCurrency, symbol: "", rate: 1 };
  const rate = c.code === s.baseCurrency ? 1 : Number(c.rate) || 1;
  return { code: c.code, symbol: c.symbol, rate };
}

export function resolveMultiplier(s: Settings, tierName?: string) {
  if (s.tiersEnabled && tierName) {
    const t = s.tiers.find((x) => x.name === tierName);
    if (t) return { multiplier: t.multiplier, tierName: t.name };
  }
  return { multiplier: s.defaultMultiplier, tierName: "" };
}

export function computeQuote(s: Settings, req: QuoteRequest) {
  const cur = resolveCurrency(s, req.currency);
  const { multiplier, tierName } = resolveMultiplier(s, req.tierName);
  const input: CalcInput = {
    lengthCm: Number(req.lengthCm) || 0,
    heightCm: Number(req.heightCm) || 0,
    tapeEdges: Number(req.tapeEdges) === 2 ? 2 : 1,
    quantity: Math.max(1, Math.floor(Number(req.quantity) || 1)),
    multiplier,
    discountType: req.discountType === "amount" ? "amount" : "pct",
    // amounts typed in the selected currency are converted back to base
    discountValue:
      req.discountType === "amount" ? (Number(req.discountValue) || 0) / cur.rate : Number(req.discountValue) || 0,
    maxDiscountPct: s.maxDiscountPct,
  };
  const result = calculate(toCost(s), input);
  return { input, result, currency: cur, multiplier, tierName };
}

/** Response for the screen. Admin-only fields are left out unless admin is true. */
export function quoteResponse(s: Settings, req: QuoteRequest, admin: boolean) {
  const q = computeQuote(s, req);
  const base = { baseCurrency: s.baseCurrency, currency: q.currency, quantity: q.input.quantity, customer: customerView(q.result) };
  if (!admin) return base;
  return {
    ...base,
    admin: {
      multiplier: q.multiplier,
      breakdown: q.result,
      lowProfit: q.result.marginPct < s.minProfitMarginPct,
      minProfitMarginPct: s.minProfitMarginPct,
    },
  };
}
