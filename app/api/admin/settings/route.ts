import { getSettingsDoc, toPlain } from "@/lib/settings";
import { isAdmin } from "@/lib/auth";
import { diffSettings, rebase, sanitizeSettings } from "@/lib/sanitize";
import { RateHistoryLog } from "@/models/RateHistoryLog";
import { fail, handle, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    return json(toPlain(await getSettingsDoc()));
  });
}

export async function PUT(req: Request) {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    const doc = await getSettingsDoc();
    const before = toPlain(doc);
    let next = sanitizeSettings(await req.json(), before);
    next = rebase(next, before.baseCurrency);
    const changes = diffSettings(before, next);
    doc.set(next);
    await doc.save();
    if (changes.length) await RateHistoryLog.insertMany(changes.map((c) => ({ ...c, source: "admin" })));
    return json(toPlain(doc));
  });
}
