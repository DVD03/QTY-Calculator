import { test } from "node:test";
import assert from "node:assert/strict";
import { simpleCalculate } from "../lib/simpleCalc.ts";
import { round2 } from "../lib/calc.ts";

const base = {
  sandpaperRate: 20, tapeRate: 0.5, lengthCm: 200, heightCm: 30, tapeEdges: 1 as const,
  labourPerDay: 40, itemCount: 10, baseCost: 10, multiplier: 3, markupPct: 10,
  discountOn: false, discountType: "pct" as const, discountValue: 0,
};

test("sketch formula", () => {
  const r = simpleCalculate(base);
  assert.equal(round2(r.mfgCost), 5); // (10 + 40) / 10
  assert.equal(round2(r.materialCost), 27); // 12 + 15
  assert.equal(round2(r.unitCost), 32);
  assert.equal(round2(r.afterMultiplier), 96);
  assert.equal(round2(r.originalPrice), 105.6); // 96 + 10%
  assert.equal(round2(r.finalPrice), 105.6);
});

test("discount only when ticked", () => {
  assert.equal(round2(simpleCalculate({ ...base, discountValue: 10 }).finalPrice), 105.6);
  const r = simpleCalculate({ ...base, discountOn: true, discountValue: 10 });
  assert.equal(round2(r.finalPrice), 95.04);
  const a = simpleCalculate({ ...base, discountOn: true, discountType: "amount", discountValue: 5.6 });
  assert.equal(round2(a.finalPrice), 100);
});

test("item count zero does not divide by zero", () => {
  const r = simpleCalculate({ ...base, itemCount: 0 });
  assert.equal(r.mfgCost, 0);
  assert.equal(r.itemCountMissing, true);
});
