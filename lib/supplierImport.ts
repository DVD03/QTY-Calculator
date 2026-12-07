// Turn spreadsheet rows into producer / product / price entries.
// Format A (template): a header row with Producer (or Supplier) | Product | Price columns.
// Format B (Supplier.xlsx style): one row of producer names, each one's products listed below it.

export type ImportRow = { supplier: string; product: string; price: number | null };

const norm = (s: string) => String(s ?? "").trim().toLowerCase();
const SUP = ["producer", "supplier", "produttore", "fornitore", "brand", "producter"];
const PROD = ["product", "prodotto", "item", "code"];
const PRICE = ["price", "gross price", "prezzo", "prezzo lordo", "gross", "cost"];

export function parsePrice(v: string): number | null {
  let s = String(v ?? "").replace(/[^\d.,-]/g, "");
  if (!s) return null;
  // "1.234,56" or "12,5" (Italian) -> dot decimals
  if (s.includes(",") && (!s.includes(".") || s.lastIndexOf(",") > s.lastIndexOf("."))) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = parseFloat(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function rowsToEntries(rows: string[][]): ImportRow[] {
  const has = (cell: string, words: string[]) => words.some((w) => norm(cell) === w || norm(cell).startsWith(w + " "));
  // Format A: look for a header row in the first 10 rows
  for (let r = 0; r < Math.min(rows.length, 10); r++) {
    const row = rows[r] || [];
    const si = row.findIndex((c) => has(c, SUP));
    const pi = row.findIndex((c) => has(c, PROD));
    if (si >= 0 && pi >= 0) {
      const ci = row.findIndex((c) => has(c, PRICE));
      const out: ImportRow[] = [];
      let lastSup = "";
      for (const line of rows.slice(r + 1)) {
        const sup = String(line?.[si] ?? "").trim() || lastSup; // allow merged/blank producer cells
        const prod = String(line?.[pi] ?? "").trim();
        if (!sup || !prod) continue;
        lastSup = sup;
        out.push({ supplier: sup, product: prod, price: ci >= 0 ? parsePrice(line?.[ci] ?? "") : null });
      }
      return out;
    }
  }
  // Format B: first row with 2+ filled cells = producer names, products below
  const hr = rows.findIndex((row) => (row || []).filter((c) => String(c ?? "").trim()).length >= 2);
  if (hr < 0) return [];
  const header = rows[hr];
  const out: ImportRow[] = [];
  header.forEach((name, ci) => {
    const sup = String(name ?? "").trim();
    if (!sup) return;
    for (const line of rows.slice(hr + 1)) {
      const prod = String(line?.[ci] ?? "").trim();
      if (prod) out.push({ supplier: sup, product: prod, price: null });
    }
  });
  return out;
}

export type ImportSummary = { rows: number; producersAdded: number; productsAdded: number; pricesUpdated: number; unchanged: number };

/** Merge entries into the Suppliers collection. Matches producers and products by name (case-insensitive). */
export async function applyImport(entries: ImportRow[], Supplier: any): Promise<ImportSummary> {
  const sum: ImportSummary = { rows: entries.length, producersAdded: 0, productsAdded: 0, pricesUpdated: 0, unchanged: 0 };
  const key = (s: string) => s.trim().toUpperCase();
  const docs = await Supplier.find();
  const bySup = new Map<string, any>(docs.map((d: any) => [key(d.name), d]));
  const touched = new Set<any>();
  for (const e of entries) {
    const name = e.supplier.trim().slice(0, 120);
    const prodName = e.product.trim().slice(0, 120);
    let doc = bySup.get(key(name));
    if (!doc) {
      doc = new Supplier({ name, products: [] });
      bySup.set(key(name), doc);
      sum.producersAdded++;
    }
    const p = doc.products.find((x: any) => key(x.name) === key(prodName));
    if (!p) {
      doc.products.push({ name: prodName, grossPrice: e.price ?? 0 });
      sum.productsAdded++;
      touched.add(doc);
    } else if (e.price != null && Number(p.grossPrice) !== e.price) {
      p.grossPrice = e.price;
      sum.pricesUpdated++;
      touched.add(doc);
    } else sum.unchanged++;
    if (doc.isNew) touched.add(doc);
  }
  for (const d of touched) await d.save();
  return sum;
}
