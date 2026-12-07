import { dbConnect } from "@/lib/db";
import { Customer } from "@/models/Customer";
import { handle, json } from "@/lib/http";

export const dynamic = "force-dynamic";

// Name suggestions while typing on the quotation form (max 8 matches).
export async function GET(req: Request) {
  return handle(async () => {
    const q = (new URL(req.url).searchParams.get("q") || "").trim().slice(0, 60);
    if (!q) return json([]);
    await dbConnect();
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const docs = await Customer.find({ $or: [{ name: rx }, { phone: rx }] }).sort({ lastQuoteAt: -1 }).limit(8).lean();
    return json(docs.map((d: any) => ({ id: String(d._id), name: d.name, phone: d.phone || "" })));
  });
}
