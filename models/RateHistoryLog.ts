import mongoose, { Schema } from "mongoose";

const RateHistoryLogSchema = new Schema(
  {
    field: String,
    oldValue: Schema.Types.Mixed,
    newValue: Schema.Types.Mixed,
    source: { type: String, default: "admin" }, // admin | live-sync
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "RateHistoryLogs" }
);

export const RateHistoryLog =
  mongoose.models.RateHistoryLog || mongoose.model("RateHistoryLog", RateHistoryLogSchema);
