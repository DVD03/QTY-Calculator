import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate, convert, round2, type CostSettings } from "../lib/calc.ts";

const cost: CostSettings = {
  sandpaperRate: 20, tapeRate: 0.5, tapeMode: "height", mfgBase: 5,
  laborCost: 4, laborMode: "perItem",
  overheads: [{ name: "Packaging", amount: 1, mode: "perItem" }],
};
const input = {
  lengthCm: 200, heightCm: 30, tapeEdges: 1 as const, quantity: 1, multiplier: 3,
  discountType: "pct" as const, discountValue: 15, maxDiscountPct: 100,
};

test("worked example in EUR", () => {
  const r = calculate(cost, input);
  assert.equal(r.areaSqCm, 6000);
  assert.equal(round2(r.areaSqm), 0.6);
  assert.equal(round2(r.sandpaperCost), 12);
  assert.equal(round2(r.tapeCost), 15);
  assert.equal(round2(r.materialsAndMfg), 32);
  assert.equal(round2(r.laborAndOverheads), 5);
  assert.equal(round2(r.unitCost), 37);
  assert.equal(round2(r.originalPrice), 111);
  assert.equal(round2(r.discountAmount), 16.65);
  assert.equal(round2(r.finalPrice), 94.35);
  assert.equal(round2(r.netProfit), 57.35);
  assert.equal(Math.round(r.marginPct * 10) / 10, 60.8);
  assert.equal(Math.round(r.actualMultiple * 100) / 100, 2.55);
});

test("worked example converted to LKR and USD", () => {
  const r = calculate(cost, input);
  const expect = {
    320: [11840, 35520, 5328, 30192, 18352],
    1.08: [39.96, 119.88, 17.98, 101.9, 61.94],
  } as Record<number, number[]>;
  for (const [rate, vals] of Object.entries(expect)) {
    const fx = Number(rate);
    const got = [r.unitCost, r.originalPrice, r.discountAmount, r.finalPrice, r.netProfit].map((v) => round2(convert(v, fx)));
    assert.deepEqual(got, vals);
  }
});

test("two-way discount: amount gives the same %", () => {
  const r = calculate(cost, { ...input, discountType: "amount", discountValue: 16.65 });
  assert.equal(round2(r.discountPct), 15);
  assert.equal(round2(r.finalPrice), 94.35);
});

test("max discount guardrail clamps", () => {
  const r = calculate(cost, { ...input, discountValue: 30, maxDiscountPct: 20 });
  assert.equal(r.discountClamped, true);
  assert.equal(r.discountPct, 20);
  assert.equal(round2(r.finalPrice), 88.8);
});

test("per m² labor, perimeter tape, quantity", () => {
  const r = calculate({ ...cost, laborMode: "perSqm", laborCost: 10, tapeMode: "perimeter" }, { ...input, quantity: 10 });
  assert.equal(round2(r.laborCost), 6);
  assert.equal(r.tapeLengthCm, 460);
  assert.equal(round2(r.tapeCost), 230);
  assert.equal(round2(r.grandTotal), round2(r.finalPrice * 10));
});
