/** Shape a stored quote for the screen. Costs and profit only for admin. */
export function publicQuote(d: any, admin: boolean) {
  const base = {
    id: String(d._id),
    quoteNumber: d.quoteNumber,
    createdAt: d.createdAt,
    customerName: d.customerName,
    projectRef: d.projectRef,
    customerPhone: d.customerPhone || "",
    product: d.product || "",
    shareToken: d.shareToken || "",
    lengthCm: d.lengthCm,
    heightCm: d.heightCm,
    areaSqm: (d.lengthCm * d.heightCm) / 10000,
    tapeEdges: d.tapeEdges,
    quantity: d.quantity,
    baseCurrency: d.baseCurrency,
    currency: d.currency,
    currencySymbol: d.currencySymbol,
    exchangeRate: d.exchangeRate,
    discountPct: d.discountPct,
    // base-currency amounts; multiply by exchangeRate (snapshot) to display
    discountAmount: d.discountAmount,
    originalPrice: d.originalPrice,
    finalPrice: d.finalPrice,
    grandTotal: d.grandTotal,
    company: d.company,
  };
  if (!admin) return base;
  return {
    ...base,
    tierName: d.tierName,
    multiplier: d.multiplier,
    unitCost: d.unitCost,
    netProfit: d.netProfit,
    grandProfit: d.grandProfit,
    marginPct: d.marginPct,
    breakdown: d.breakdown,
    costSnapshot: d.costSnapshot,
  };
}
export type QuoteView = ReturnType<typeof publicQuote> & Partial<{
  tierName: string; multiplier: number; unitCost: number; netProfit: number; grandProfit: number; marginPct: number;
  breakdown: any; costSnapshot: any;
}>;
