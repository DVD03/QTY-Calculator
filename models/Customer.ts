import mongoose, { Schema } from "mongoose";

const CustomerSchema = new Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, default: "" },
    quoteCount: { type: Number, default: 0 },
    lastQuoteAt: { type: Date },
    lastQuoteNumber: { type: String, default: "" },
  },
  { timestamps: true, collection: "Customers" }
);

export const Customer = mongoose.models.Customer || mongoose.model("Customer", CustomerSchema);

export interface CustomerView { id: string; name: string; phone: string; quoteCount: number; lastQuoteAt?: string; lastQuoteNumber?: string }

export const toCustomerView = (d: any): CustomerView => ({
  id: String(d._id),
  name: d.name,
  phone: d.phone || "",
  quoteCount: d.quoteCount || 0,
  lastQuoteAt: d.lastQuoteAt ? new Date(d.lastQuoteAt).toISOString() : undefined,
  lastQuoteNumber: d.lastQuoteNumber || "",
});

export const cleanName = (v: unknown) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
export const cleanPhone = (v: unknown) => String(v ?? "").trim().replace(/[^\d+()\s-]/g, "").slice(0, 30);
const digits = (s: string) => s.replace(/\D/g, "");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Save the customer of a quotation: matched by phone (if given) or by name. */
export async function recordCustomer(nameIn: unknown, phoneIn: unknown, quoteNumber: string) {
  const name = cleanName(nameIn);
  const phone = cleanPhone(phoneIn);
  if (!name) return;
  let doc: any = null;
  if (digits(phone)) {
    const all = await Customer.find({ phone: { $ne: "" } });
    doc = all.find((c: any) => digits(c.phone).slice(-9) === digits(phone).slice(-9)) || null;
  }
  if (!doc) doc = await Customer.findOne({ name: new RegExp(`^${esc(name)}$`, "i") });
  if (!doc) doc = new Customer({ name, phone });
  doc.name = name;
  if (phone) doc.phone = phone;
  doc.quoteCount = (doc.quoteCount || 0) + 1;
  doc.lastQuoteAt = new Date();
  doc.lastQuoteNumber = quoteNumber;
  await doc.save();
}
