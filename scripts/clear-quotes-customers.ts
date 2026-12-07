// Deletes ALL saved quotations and customers, and restarts quote numbers at 001.
// Producers/products, settings and logos are not touched.
// Run: npx tsx --env-file=.env.local scripts/clear-quotes-customers.ts
import mongoose from "mongoose";
import { dbConnect } from "../lib/db";
import { Quote } from "../models/Quote";
import { Customer } from "../models/Customer";
import { Counter } from "../models/Counter";

async function main() {
  await dbConnect();
  const q = await Quote.deleteMany({});
  const c = await Customer.deleteMany({});
  const n = await Counter.deleteMany({ _id: /^quote-/ });
  console.log(`Deleted ${q.deletedCount} quotations, ${c.deletedCount} customers, reset ${n.deletedCount} quote counter(s).`);
  console.log(`Left: ${await Quote.countDocuments()} quotations, ${await Customer.countDocuments()} customers.`);
  await mongoose.disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
