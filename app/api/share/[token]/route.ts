import { dbConnect } from "@/lib/db";
import { Quote } from "@/models/Quote";
import { fail, handle, json } from "@/lib/http";
import { publicQuote } from "@/lib/quoteView";

export const dynamic = "force-dynamic";

// Customer link: only the customer-facing quotation, found by its random token.
export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    const { token } = await ctx.params;
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return fail("Not found", 404);
    await dbConnect();
    const d = await Quote.findOne({ shareToken: token }).lean();
    if (!d) return fail("Not found", 404);
    return json(publicQuote(d, false));
  });
}
