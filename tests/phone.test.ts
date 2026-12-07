import { test } from "node:test";
import assert from "node:assert/strict";
import { waNumber } from "../lib/phone";
import { rowsToEntries, parsePrice } from "../lib/supplierImport";

test("WhatsApp numbers get a country code", () => {
  assert.equal(waNumber("+39 331 999 1293"), "393319991293");
  assert.equal(waNumber("0039 331 9991293"), "393319991293");
  assert.equal(waNumber("077 123 4567"), "94771234567");
  assert.equal(waNumber("331 999 1293"), "393319991293");
  assert.equal(waNumber("94771234567"), "94771234567");
});

test("price parsing accepts Italian and English formats", () => {
  assert.equal(parsePrice("18,50"), 18.5);
  assert.equal(parsePrice("1.234,5"), 1234.5);
  assert.equal(parsePrice("€ 1,234.50"), 1234.5);
  assert.equal(parsePrice(""), null);
});

test("import reads template rows and producer-column layout", () => {
  const a = rowsToEntries([["Producer", "Product", "Price"], ["3M", "217EA", "18.5"], ["", "237X", ""]]);
  assert.deepEqual(a, [{ supplier: "3M", product: "217EA", price: 18.5 }, { supplier: "3M", product: "237X", price: null }]);
  const b = rowsToEntries([["", "", "Producter"], ["3M", "NORTON"], ["217EA", "R222"], ["", "R230"]]);
  assert.deepEqual(b.map((x) => `${x.supplier}/${x.product}`), ["3M/217EA", "NORTON/R222", "NORTON/R230"]);
});

import { joinPhone, splitPhone } from "../lib/countries";
test("country picker joins and splits numbers", () => {
  assert.equal(joinPhone("LK", "077 123 4567"), "+94 77 123 4567");
  assert.equal(joinPhone("IT", "331 555 1234"), "+39 331 555 1234");
  assert.equal(joinPhone("AE", "050 123 4567"), "+971 50 123 4567");
  assert.equal(joinPhone("GB", "+44 7700 900123"), "+44 7700 900123");
  assert.deepEqual(splitPhone("+94 77 123 4567"), { iso: "LK", national: "77 123 4567" });
  assert.deepEqual(splitPhone("+39 331 555 1234"), { iso: "IT", national: "331 555 1234" });
  assert.deepEqual(splitPhone("+971501234567"), { iso: "AE", national: "501234567" });
  assert.deepEqual(splitPhone("+1 212 555 0100"), { iso: "US", national: "212 555 0100" });
  assert.equal(splitPhone("077 123"), null);
});
