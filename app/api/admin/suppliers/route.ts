import { dbConnect } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { Supplier, sanitizeSupplier, toSupplierView } from "@/models/Supplier";
import { fail, handle, json } from "@/lib/http";

export async function POST(req: Request) {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    const data = sanitizeSupplier(await req.json());
    if (!data.name) return fail("Supplier name is required");
    await dbConnect();
    const doc = await Supplier.create(data);
    return json(toSupplierView(doc.toObject()), 201);
  });
}
