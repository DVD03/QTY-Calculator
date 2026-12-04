import mongoose, { Schema } from "mongoose";

const CounterSchema = new Schema({ _id: String, seq: { type: Number, default: 0 } }, { collection: "Counters" });
export const Counter = mongoose.models.Counter || mongoose.model("Counter", CounterSchema);

export async function nextQuoteNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const c = await Counter.findOneAndUpdate(
    { _id: `quote-${year}` },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  ).lean<{ seq: number }>();
  return `QT-${year}-${String(c!.seq).padStart(3, "0")}`;
}
