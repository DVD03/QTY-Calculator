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
      name: { type: String, default: "Italanka Abrasive (Pvt) Ltd" },
      address: { type: String, default: "No 218/37, Walpita, Batawala, Padukka, Sri Lanka\nVia Caravaggio 31, 20851 Lissone (MB), Italy" },
      phone: { type: String, default: "+39 331 999 1293  /  011 283 0005" },
      email: { type: String, default: "" },
      vat: { type: String, default: "" },
      logoDataUrl: { type: String, default: "" },
      quoteFooter: { type: String, default: "Prices valid for 30 days from the quote date." },
    },
    adminPinHash: { type: String, default: "" },
    // calculation sheet logos (data URLs); empty = built-in default
    sheetLogoLk: { type: String, default: "" },
    sheetLogoIt: { type: String, default: "" },
    // WhatsApp numbers offered when sending a calculation sheet (first = default, the owner)
    shareNumbers: { type: [String], default: ["+39 331 999 1293"] },
    // business-card company details were filled in once; after that the admin's edits are kept as typed
    companyFilled: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "SystemSettings" }
);

export type SystemSettingsDoc = InferSchemaType<typeof SystemSettingsSchema>;
export const SystemSettings =
  mongoose.models.SystemSettings || mongoose.model("SystemSettings", SystemSettingsSchema);
