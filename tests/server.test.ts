import { test } from "node:test";
import assert from "node:assert/strict";
import { quoteResponse } from "../lib/quote.ts";
import { rebase, sanitizeSettings } from "../lib/sanitize.ts";
import { round2 } from "../lib/calc.ts";

const s: any = {
  baseCurrency: "EUR",
  currencies: [
    { code: "EUR", symbol: "€", rate: 1, locked: true, active: true },
    { code: "LKR", symbol: "Rs. ", rate: 320, locked: true, active: true },
    { code: "USD", symbol: "$", rate: 1.08, locked: true, active: true },
  ],
  sandpaperRate: 20, tapeRate: 0.5, tapeMode: "height", mfgBase: 5, laborCost: 4, laborMode: "perItem",
  overheads: [{ name: "Packaging", amount: 1, mode: "perItem" }],
  defaultMultiplier: 3, tiers: [{ name: "Wholesale", multiplier: 2.2 }], tiersEnabled: true,
  maxDiscountPct: 20, minProfitMarginPct: 30, company: { name: "X" },
};
const req: any = { lengthCm: 200, heightCm: 30, tapeEdges: 1, quantity: 1, currency: "LKR", discountType: "pct", discountValue: 15 };

test("customer response hides costs; LKR final 30,192", () => {
  const r: any = quoteResponse(s, req, false);
  assert.equal(r.admin, undefined);
  const flat = JSON.stringify(r);
  for (const k of ["unitCost", "netProfit", "multiplier", "sandpaper"]) assert.ok(!flat.includes(k), k);
  assert.equal(round2(r.customer.finalPrice * r.currency.rate), 30192);
});

test("admin response has profit", () => {
  const r: any = quoteResponse(s, req, true);
  assert.equal(round2(r.admin.breakdown.netProfit * 320), 18352);
  assert.equal(r.admin.lowProfit, false);
});

test("discount amount typed in LKR syncs to 15%", () => {
  const r: any = quoteResponse(s, { ...req, discountType: "amount", discountValue: 5328 }, false);
  assert.equal(round2(r.customer.discountPct), 15);
});

test("tier by name", () => {
  const r: any = quoteResponse(s, { ...req, tierName: "Wholesale", discountValue: 0 }, true);
  assert.equal(r.admin.multiplier, 2.2);
});

test("rebase to LKR keeps prices", () => {
  const next = rebase(sanitizeSettings({ ...s, baseCurrency: "LKR" }, s), "EUR");
  assert.equal(next.sandpaperRate, 6400);
  assert.equal(next.currencies.find((c) => c.code === "EUR")!.rate, 0.003125);
  const r: any = quoteResponse(next as any, { ...req, currency: "LKR" }, true);
  assert.equal(round2(r.customer.finalPrice), 30192);
});
