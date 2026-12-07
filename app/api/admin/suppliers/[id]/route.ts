import mongoose from "mongoose";
import { dbConnect } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { Supplier, sanitizeSupplier, toSupplierView } from "@/models/Supplier";
import { fail, handle, json } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, ctx: Ctx) {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    const { id } = await ctx.params;
    if (!mongoose.isValidObjectId(id)) return fail("Not found", 404);
    const data = sanitizeSupplier(await req.json());
    if (!data.name) return fail("Supplier name is required");
    await dbConnect();
    const doc = await Supplier.findById(id);
    if (!doc) return fail("Not found", 404);
    doc.set(data);
    await doc.save();
    return json(toSupplierView(doc.toObject()));
  });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    const { id } = await ctx.params;
    if (!mongoose.isValidObjectId(id)) return fail("Not found", 404);
    await dbConnect();
    await Supplier.findByIdAndDelete(id);
    return json({ ok: true });
  });
}
