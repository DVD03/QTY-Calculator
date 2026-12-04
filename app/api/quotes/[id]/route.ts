import mongoose from "mongoose";
import { dbConnect } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { Quote } from "@/models/Quote";
import { fail, handle, json } from "@/lib/http";
import { publicQuote } from "@/lib/quoteView";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await ctx.params;
    if (!mongoose.isValidObjectId(id)) return fail("Not found", 404);
    await dbConnect();
    const d = await Quote.findById(id).lean();
    if (!d) return fail("Not found", 404);
    return json(publicQuote(d, await isAdmin()));
  });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    const { id } = await ctx.params;
    if (!mongoose.isValidObjectId(id)) return fail("Not found", 404);
    await dbConnect();
    await Quote.findByIdAndDelete(id);
    return json({ ok: true });
  });
}
