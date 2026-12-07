import { randomBytes } from "node:crypto";
import mongoose, { Schema } from "mongoose";

const QuoteSchema = new Schema(
  {
    quoteNumber: { type: String, unique: true, index: true },
    customerName: { type: String, default: "" },
    projectRef: { type: String, default: "" },
    customerPhone: { type: String, default: "" },
    product: { type: String, default: "" },
    // random token for the customer view / download link (/q/<token>)
    shareToken: { type: String, index: true, sparse: true },
    lengthCm: Number,
    heightCm: Number,
    tapeEdges: Number,
    quantity: Number,
    multiplier: Number,
    tierName: String,
    // currency snapshot
    baseCurrency: String,
    currency: String,
    currencySymbol: String,
    exchangeRate: Number,
    // pricing (base currency, per unit unless "grand")
    discountType: String,
    discountPct: Number,
    discountAmount: Number,
    originalPrice: Number,
    finalPrice: Number,
    grandTotal: Number,
    unitCost: Number,
    netProfit: Number,
    grandProfit: Number,
    marginPct: Number,
    // full snapshot of rates/costs at the time of saving; never recalculated
    costSnapshot: { type: Schema.Types.Mixed },
    breakdown: { type: Schema.Types.Mixed },
    company: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: "Quotes" }
);

export const newShareToken = () => randomBytes(16).toString("base64url");

export const Quote = mongoose.models.Quote || mongoose.model("Quote", QuoteSchema);
