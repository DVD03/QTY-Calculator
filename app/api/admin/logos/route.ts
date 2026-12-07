import { isAdmin } from "@/lib/auth";
import { getSettingsDoc } from "@/lib/settings";
import { fail, handle, json } from "@/lib/http";
import { SHEET_LOGOS, isSlot } from "@/lib/sheetLogos";

export const dynamic = "force-dynamic";

// Replace (or reset with an empty dataUrl) one calculation sheet logo.
export async function PUT(req: Request) {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    const { slot, dataUrl } = await req.json();
    if (!isSlot(String(slot))) return fail("Unknown logo");
    const v = String(dataUrl || "");
    if (v && !/^data:image\/(png|jpeg);base64,/.test(v)) return fail("Use a PNG or JPG image");
    if (v.length > 1_500_000) return fail("Logo is too large");
    const doc = await getSettingsDoc();
    doc.set(SHEET_LOGOS[slot as "lk" | "it"].field, v);
    await doc.save();
    return json({ ok: true });
  });
}
