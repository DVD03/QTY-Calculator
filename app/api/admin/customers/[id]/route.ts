import mongoose from "mongoose";
import { dbConnect } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { Customer, cleanName, cleanPhone, toCustomerView } from "@/models/Customer";
import { fail, handle, json } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return fail("Not found", 404);
    const b = await req.json();
    const name = cleanName(b.name);
    if (!name) return fail("Customer name is required");
    await dbConnect();
    const doc = await Customer.findByIdAndUpdate(id, { name, phone: cleanPhone(b.phone) }, { new: true }).lean();
    if (!doc) return fail("Not found", 404);
    return json(toCustomerView(doc));
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return fail("Not found", 404);
    await dbConnect();
    await Customer.findByIdAndDelete(id);
    return json({ ok: true });
  });
}
