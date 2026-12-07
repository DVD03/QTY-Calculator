import { dbConnect } from "@/lib/db";
import { Supplier, toSupplierView } from "@/models/Supplier";
import { handle, json } from "@/lib/http";

export const dynamic = "force-dynamic";

// Supplier and product list for the main screen dropdowns.
export async function GET() {
  return handle(async () => {
    await dbConnect();
    const docs = await Supplier.find().sort({ name: 1 }).lean();
    return json(docs.map(toSupplierView));
  });
}
