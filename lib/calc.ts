// GLX pricing engine. Pure functions, no I/O, so the same code runs on the
// server (authoritative) and in tests. All money is computed in the BASE
// currency at full precision and only rounded for display.

export type CostMode = "perItem" | "perSqm";
export type TapeMode = "height" | "perimeter";

export interface Overhead {
  name: string;
  amount: number; // base currency
  mode: CostMode;
}

export interface CostSettings {
  sandpaperRate: number; // base / m²
  tapeRate: number; // base / cm
  tapeMode: TapeMode; // "height" = height × edges, "perimeter" = 2 × (L + H)
  mfgBase: number; // base / item
  laborCost: number; // base / item or / m²
  laborMode: CostMode;
  overheads: Overhead[];
}

export interface CalcInput {
  lengthCm: number;
  heightCm: number;
  tapeEdges: 1 | 2;
  quantity: number;
  multiplier: number;
  // Discount is either a % of the list price, or a fixed amount per unit in BASE currency.
  discountType: "pct" | "amount";
  discountValue: number;
  maxDiscountPct: number; // guardrail, 0-100
}

export interface CalcResult {
  areaSqCm: number;
  areaSqm: number;
  sandpaperCost: number;
  tapeCost: number;
  tapeLengthCm: number;
  mfgBase: number;
  laborCost: number;
  overheadsCost: number;
  overheadLines: { name: string; amount: number }[];
  materialsAndMfg: number; // sandpaper + tape + mfg base
  laborAndOverheads: number; // labor + overheads
  unitCost: number; // true unit production cost
  originalPrice: number; // list price per unit
  discountPct: number; // effective %, after guardrail
  discountAmount: number; // per unit
  discountClamped: boolean; // true if the guardrail cut the requested discount
  finalPrice: number; // per unit
  netProfit: number; // per unit
  marginPct: number; // net profit / final price
  actualMultiple: number; // final price / unit cost
  grandTotal: number; // final price × qty
  grandOriginal: number;
  grandDiscount: number;
  grandCost: number;
  grandProfit: number;
}

const num = (v: unknown, fallback = 0) => {
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : fallback;
};

export function calculate(cost: CostSettings, input: CalcInput): CalcResult {
  const L = Math.max(0, num(input.lengthCm));
  const H = Math.max(0, num(input.heightCm));
  const qty = Math.max(1, Math.floor(num(input.quantity, 1)));
  const edges = input.tapeEdges === 2 ? 2 : 1;

  // Step A: area & materials (cm² ÷ 10,000 = m²; fixes the Excel 10,000 ÷ cm² bug)
  const areaSqCm = L * H;
  const areaSqm = areaSqCm / 10000;
  const sandpaperCost = areaSqm * num(cost.sandpaperRate);
  const tapeLengthCm = cost.tapeMode === "perimeter" ? 2 * (L + H) : H * edges;
  const tapeCost = tapeLengthCm * num(cost.tapeRate);

  // Step B: production, labor, overheads
  const perUnit = (amount: number, mode: CostMode) =>
    mode === "perSqm" ? num(amount) * areaSqm : num(amount);
  const mfgBase = num(cost.mfgBase);
  const laborCost = perUnit(cost.laborCost, cost.laborMode);
  const overheadLines = (cost.overheads || []).map((o) => ({
    name: o.name,
    amount: perUnit(o.amount, o.mode),
  }));
  const overheadsCost = overheadLines.reduce((s, o) => s + o.amount, 0);
  const materialsAndMfg = sandpaperCost + tapeCost + mfgBase;
  const laborAndOverheads = laborCost + overheadsCost;
  const unitCost = materialsAndMfg + laborAndOverheads;

  // Step C: markup & discount
  const multiplier = Math.max(0, num(input.multiplier, 1));
  const originalPrice = unitCost * multiplier;
  const maxPct = Math.min(100, Math.max(0, num(input.maxDiscountPct, 100)));

  let requestedPct: number;
  if (input.discountType === "amount") {
    requestedPct = originalPrice > 0 ? (num(input.discountValue) / originalPrice) * 100 : 0;
  } else {
    requestedPct = num(input.discountValue);
  }
  requestedPct = Math.max(0, requestedPct);
  const discountClamped = requestedPct > maxPct + 1e-9;
  const discountPct = Math.min(requestedPct, maxPct);
  const discountAmount =
    input.discountType === "amount" && !discountClamped
      ? Math.max(0, num(input.discountValue))
      : originalPrice * (discountPct / 100);

  const finalPrice = originalPrice - discountAmount;
  const netProfit = finalPrice - unitCost;
  const marginPct = finalPrice > 0 ? (netProfit / finalPrice) * 100 : 0;
  const actualMultiple = unitCost > 0 ? finalPrice / unitCost : 0;

  return {
    areaSqCm,
    areaSqm,
    sandpaperCost,
    tapeCost,
    tapeLengthCm,
    mfgBase,
    laborCost,
    overheadsCost,
    overheadLines,
    materialsAndMfg,
    laborAndOverheads,
    unitCost,
    originalPrice,
    discountPct,
    discountAmount,
    discountClamped,
    finalPrice,
    netProfit,
    marginPct,
    actualMultiple,
    grandTotal: finalPrice * qty,
    grandOriginal: originalPrice * qty,
    grandDiscount: discountAmount * qty,
    grandCost: unitCost * qty,
    grandProfit: netProfit * qty,
  };
}

/** Convert a base-currency amount into another currency. rate = units of target per 1 base. */
export const convert = (baseAmount: number, rate: number) => baseAmount * rate;

/** Round half away from zero to 2 dp, avoiding binary float artifacts (e.g. 1.005). */
export function round2(n: number): number {
  const r = Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100;
  return n < 0 ? -r : r;
}

export function formatMoney(amount: number, symbol: string): string {
  const v = round2(amount);
  const s = Math.abs(v).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${v < 0 ? "-" : ""}${symbol}${s}`;
}

/** Fields that are safe to show a customer. Never includes costs or profit. */
export function customerView(r: CalcResult) {
  return {
    areaSqm: r.areaSqm,
    originalPrice: r.originalPrice,
    discountPct: r.discountPct,
    discountAmount: r.discountAmount,
    discountClamped: r.discountClamped,
    finalPrice: r.finalPrice,
    grandTotal: r.grandTotal,
    grandOriginal: r.grandOriginal,
    grandDiscount: r.grandDiscount,
  };
}
export type CustomerResult = ReturnType<typeof customerView>;
