// One-off import of producers and their products from data/supplier-list.json
// (made from Supplier.xlsx). Safe to run again: existing producers are matched by
// name, only missing products are added, and existing gross prices are never changed.
// Run: npm run import:suppliers
import { readFileSync } from "node:fs";
import { join } from "node:path";
import mongoose from "mongoose";
import { dbConnect } from "../lib/db";
import { Supplier } from "../models/Supplier";

type Row = { name: string; products: string[] };

async function main() {
  const rows: Row[] = JSON.parse(readFileSync(join(process.cwd(), "data", "supplier-list.json"), "utf8"));
  await dbConnect();
  const existing = await Supplier.find();
  const byName = new Map(existing.map((d: any) => [String(d.name).trim().toUpperCase(), d]));

  for (const row of rows) {
    const key = row.name.trim().toUpperCase();
    const doc: any = byName.get(key);
    if (!doc) {
      await Supplier.create({ name: row.name, products: row.products.map((name) => ({ name, grossPrice: 0 })) });
      console.log(`+ ${row.name}: created with ${row.products.length} products`);
      continue;
    }
    const have = new Set((doc.products || []).map((p: any) => String(p.name).trim().toUpperCase()));
    const missing = row.products.filter((p) => !have.has(p.trim().toUpperCase()));
    if (missing.length) {
      doc.products.push(...missing.map((name) => ({ name, grossPrice: 0 })));
      await doc.save();
    }
    console.log(`= ${doc.name}: already there, ${missing.length} product(s) added`);
  }
  console.log(`Done. Producers in database: ${await Supplier.countDocuments()}`);
  await mongoose.disconnect();
}

main().catch(async (e) => {
  console.error(e.message || e);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
