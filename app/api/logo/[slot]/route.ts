import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { SystemSettings } from "@/models/SystemSettings";
import { SHEET_LOGOS, isSlot } from "@/lib/sheetLogos";

export const dynamic = "force-dynamic";

// Calculation sheet logo: the uploaded one, or the built-in default.
export async function GET(req: Request, ctx: { params: Promise<{ slot: string }> }) {
  const { slot } = await ctx.params;
  if (!isSlot(slot)) return new NextResponse("Not found", { status: 404 });
  const { field, fallback } = SHEET_LOGOS[slot];
  try {
    await dbConnect();
    const doc: any = await SystemSettings.findOne({ key: "main" }, { [field]: 1 }).lean();
    const m = String(doc?.[field] || "").match(/^data:(image\/(?:png|jpeg));base64,(.+)$/);
    if (m) {
      return new NextResponse(Buffer.from(m[2], "base64"), { headers: { "Content-Type": m[1], "Cache-Control": "no-store" } });
    }
  } catch { /* fall back to the default */ }
  return NextResponse.redirect(new URL(fallback, req.url), { headers: { "Cache-Control": "no-store" } });
}
