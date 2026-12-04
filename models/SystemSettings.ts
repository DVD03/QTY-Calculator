import mongoose, { Schema, type InferSchemaType } from "mongoose";

const OverheadSchema = new Schema(
  { name: String, amount: Number, mode: { type: String, enum: ["perItem", "perSqm"], default: "perItem" } },
  { _id: false }
);
const CurrencySchema = new Schema(
  {
    code: String, // EUR, LKR...
    symbol: String, // €, Rs. ...
    rate: Number, // units per 1 base currency
    locked: { type: Boolean, default: true }, // locked = custom rate, skipped by live sync
    active: { type: Boolean, default: true },
  },
  { _id: false }
);
const TierSchema = new Schema({ name: String, multiplier: Number }, { _id: false });

const SystemSettingsSchema = new Schema(
  {
    key: { type: String, default: "main", unique: true },
    baseCurrency: { type: String, default: "EUR" },
    currencies: { type: [CurrencySchema], default: [] },
    sandpaperRate: { type: Number, default: 20 },
    tapeRate: { type: Number, default: 0.5 },
    tapeMode: { type: String, enum: ["height", "perimeter"], default: "height" },
    mfgBase: { type: Number, default: 5 },
    laborCost: { type: Number, default: 4 },
    laborMode: { type: String, enum: ["perItem", "perSqm"], default: "perItem" },
    overheads: { type: [OverheadSchema], default: [] },
    defaultMultiplier: { type: Number, default: 3 },
    tiers: { type: [TierSchema], default: [] },
    tiersEnabled: { type: Boolean, default: false },
    maxDiscountPct: { type: Number, default: 20 },
    minProfitMarginPct: { type: Number, default: 30 },
    company: {
      name: { type: String, default: "Your Company Name" },
      address: { type: String, default: "Street, City, Country" },
      phone: { type: String, default: "+00 000 000 000" },
      email: { type: String, default: "sales@example.com" },
      vat: { type: String, default: "" },
      logoDataUrl: { type: String, default: "" },
      quoteFooter: { type: String, default: "Prices valid for 30 days from the quote date." },
    },
    adminPinHash: { type: String, default: "" },
  },
  { timestamps: true, collection: "SystemSettings" }
);

export type SystemSettingsDoc = InferSchemaType<typeof SystemSettingsSchema>;
export const SystemSettings =
  mongoose.models.SystemSettings || mongoose.model("SystemSettings", SystemSettingsSchema);
