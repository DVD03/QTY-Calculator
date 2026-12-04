import { getSettingsDoc, toCost, toPlain } from "@/lib/settings";
import { computeQuote } from "@/lib/quote";
import { isAdmin } from "@/lib/auth";
import { Quote } from "@/models/Quote";
import { nextQuoteNumber } from "@/models/Counter";
import { fail, handle, json } from "@/lib/http";
import { publicQuote } from "@/lib/quoteView";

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
