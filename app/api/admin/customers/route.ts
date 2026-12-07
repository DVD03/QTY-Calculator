import { dbConnect } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { Customer, cleanName, cleanPhone, toCustomerView } from "@/models/Customer";
import { fail, handle, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    await dbConnect();
    const docs = await Customer.find().sort({ name: 1 }).collation({ locale: "en" }).limit(5000).lean();
    return json(docs.map(toCustomerView));
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    const b = await req.json();
    const name = cleanName(b.name);
    if (!name) return fail("Customer name is required");
    await dbConnect();
    const doc = await Customer.create({ name, phone: cleanPhone(b.phone) });
    return json(toCustomerView(doc.toObject()), 201);
  });
}
