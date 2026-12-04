import { getSettingsDoc, toCost, toPlain } from "@/lib/settings";
import { computeQuote } from "@/lib/quote";
import { isAdmin } from "@/lib/auth";
import { Quote } from "@/models/Quote";
import { nextQuoteNumber } from "@/models/Counter";
import { fail, handle, json } from "@/lib/http";
import { publicQuote } from "@/lib/quoteView";
import { simpleCalculate } from "@/lib/simpleCalc";
import { resolveCurrency } from "@/lib/quote";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handle(async () => {
    const admin = await isAdmin();
    await getSettingsDoc(); // ensures DB connection
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") || "").trim();
    const currency = url.searchParams.get("currency") || "";
    const filter: any = {};
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ quoteNumber: rx }, { customerName: rx }, { projectRef: rx }];
    }
    if (currency) filter.currency = currency;
    const docs = await Quote.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    return json(docs.map((d: any) => publicQuote(d, admin)));
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const body = await req.json();
    const s = toPlain(await getSettingsDoc());
    if (body.mode === "simple") return json(publicQuote(await saveSimple(body, s), await isAdmin()), 201);
    if (!(Number(body.lengthCm) > 0 && Number(body.heightCm) > 0)) return fail("Length and height are required");
    const { input, result, currency, multiplier, tierName } = computeQuote(s, body);
    const quoteNumber = await nextQuoteNumber();
    const doc = await Quote.create({
      quoteNumber,
      customerName: String(body.customerName || "").slice(0, 120),
      projectRef: String(body.projectRef || "").slice(0, 120),
      lengthCm: input.lengthCm,
      heightCm: input.heightCm,
      tapeEdges: input.tapeEdges,
      quantity: input.quantity,
      multiplier,
      tierName,
      baseCurrency: s.baseCurrency,
      currency: currency.code,
      currencySymbol: currency.symbol,
      exchangeRate: currency.rate,
      discountType: input.discountType,
      discountPct: result.discountPct,
      discountAmount: result.discountAmount,
      originalPrice: result.originalPrice,
      finalPrice: result.finalPrice,
      grandTotal: result.grandTotal,
      unitCost: result.unitCost,
      netProfit: result.netProfit,
      grandProfit: result.grandProfit,
      marginPct: result.marginPct,
      costSnapshot: { ...toCost(s), maxDiscountPct: s.maxDiscountPct, currencies: s.currencies },
      breakdown: result,
      company: s.company,
    });
    return json(publicQuote(doc.toObject(), await isAdmin()), 201);
  });
}

// Main-screen (sketch) formula: inputs typed on screen, recomputed here so stored numbers are trustworthy.
async function saveSimple(body: any, s: ReturnType<typeof toPlain>) {
  const r = simpleCalculate(body.inputs || {});
  const currency = resolveCurrency(s, body.currency);
  const quoteNumber = await nextQuoteNumber();
  const doc = await Quote.create({
    quoteNumber,
    customerName: String(body.customerName || "").slice(0, 120),
    projectRef: String(body.projectRef || "").slice(0, 120),
    lengthCm: r.input.lengthCm,
    heightCm: r.input.heightCm,
    tapeEdges: r.input.tapeEdges,
    quantity: 1,
    multiplier: r.input.multiplier,
    tierName: "",
    baseCurrency: s.baseCurrency,
    currency: currency.code,
    currencySymbol: currency.symbol,
    exchangeRate: currency.rate,
    discountType: r.input.discountType,
    discountPct: r.discountPct,
    discountAmount: r.discountAmount,
    originalPrice: r.originalPrice,
    finalPrice: r.finalPrice,
    grandTotal: r.finalPrice,
    unitCost: r.unitCost,
    netProfit: r.netProfit,
    grandProfit: r.netProfit,
    marginPct: r.marginPct,
    costSnapshot: { mode: "simple", ...r.input },
    breakdown: r,
    company: s.company,
  });
  return doc.toObject();
}
