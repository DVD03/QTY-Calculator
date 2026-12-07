import { getSettingsDoc } from "@/lib/settings";
import { isAdmin } from "@/lib/auth";
import { fail, handle, json } from "@/lib/http";

export const dynamic = "force-dynamic";

const OWNER = "+39 331 999 1293";
const clean = (v: unknown) => String(v ?? "").trim().replace(/[^\d+()\s-]/g, "").slice(0, 30);

// WhatsApp numbers offered when sending a calculation sheet. First one is the default.
export async function GET() {
  return handle(async () => {
    const doc = await getSettingsDoc();
    const list: string[] = (doc.shareNumbers || []).map(clean).filter(Boolean);
    return json(list.length ? list : [OWNER]);
  });
}

export async function PUT(req: Request) {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    const b = await req.json();
    const seen = new Set<string>();
    const list = (Array.isArray(b?.numbers) ? b.numbers : [])
      .map(clean)
      .filter((n: string) => n.replace(/\D/g, "").length >= 6 && !seen.has(n.replace(/\D/g, "")) && seen.add(n.replace(/\D/g, "")))
      .slice(0, 20);
    if (!list.length) return fail("Add at least one number", 400);
    const doc = await getSettingsDoc();
    doc.set("shareNumbers", list);
    await doc.save();
    return json(list);
  });
}
