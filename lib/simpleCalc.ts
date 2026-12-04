// Main-screen formula (from the hand sketch, Dec 2026). All inputs are in the base currency (EUR).
//
//   One item manufacturing cost = (base cost + labour cost per day) ÷ item count
//   Material cost               = sand paper (m² × rate) + tape (height × edges × rate)
//   Cost per item               = material cost + one item manufacturing cost
//   Price                       = cost per item × multiplier, then + markup %
//   Final price                 = price − discount (only if the discount box is ticked)

export interface SimpleInput {
  sandpaperRate: number; // EUR / m²
  tapeRate: number; // EUR / cm
  lengthCm: number;
  heightCm: number;
  tapeEdges: 1 | 2;
  labourPerDay: number; // EUR
  itemCount: number; // items made per day
  baseCost: number; // EUR
  multiplier: number;
  markupPct: number;
  discountOn: boolean;
  discountType: "pct" | "amount";
  discountValue: number; // % or EUR amount per item
}

const n = (v: unknown, d = 0) => {
  const x = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(x) ? x : d;
};

export function normalizeSimple(b: any): SimpleInput {
  return {
    sandpaperRate: Math.max(0, n(b.sandpaperRate)),
    tapeRate: Math.max(0, n(b.tapeRate)),
    lengthCm: Math.max(0, n(b.lengthCm)),
    heightCm: Math.max(0, n(b.heightCm)),
    tapeEdges: n(b.tapeEdges) === 2 ? 2 : 1,
    labourPerDay: Math.max(0, n(b.labourPerDay)),
    itemCount: Math.max(0, n(b.itemCount)),
    baseCost: Math.max(0, n(b.baseCost)),
    multiplier: Math.max(0, n(b.multiplier, 1)),
    markupPct: n(b.markupPct),
    discountOn: !!b.discountOn,
    discountType: b.discountType === "amount" ? "amount" : "pct",
    discountValue: Math.max(0, n(b.discountValue)),
  };
}

export function simpleCalculate(raw: SimpleInput) {
  const i = normalizeSimple(raw);
  const areaSqm = (i.lengthCm * i.heightCm) / 10000;
  const sandpaperCost = areaSqm * i.sandpaperRate;
  const tapeLengthCm = i.heightCm * i.tapeEdges;
  const tapeCost = tapeLengthCm * i.tapeRate;
  const materialCost = sandpaperCost + tapeCost;
  const mfgCost = i.itemCount > 0 ? (i.baseCost + i.labourPerDay) / i.itemCount : 0;
  const unitCost = materialCost + mfgCost;
  const afterMultiplier = unitCost * i.multiplier;
  const markupAmount = afterMultiplier * (i.markupPct / 100);
  const originalPrice = afterMultiplier + markupAmount;

  let discountAmount = 0;
  if (i.discountOn) {
    discountAmount = i.discountType === "pct" ? originalPrice * (i.discountValue / 100) : i.discountValue;
    discountAmount = Math.min(Math.max(0, discountAmount), originalPrice);
  }
  const discountPct = originalPrice > 0 ? (discountAmount / originalPrice) * 100 : 0;
  const finalPrice = originalPrice - discountAmount;
  const netProfit = finalPrice - unitCost;
  return {
    input: i,
    areaSqm,
    sandpaperCost,
    tapeLengthCm,
    tapeCost,
    materialCost,
    mfgCost,
    unitCost,
    afterMultiplier,
    markupAmount,
    originalPrice,
    discountAmount,
    discountPct,
    finalPrice,
    netProfit,
    marginPct: finalPrice > 0 ? (netProfit / finalPrice) * 100 : 0,
    itemCountMissing: i.itemCount <= 0,
  };
}
export type SimpleResult = ReturnType<typeof simpleCalculate>;
