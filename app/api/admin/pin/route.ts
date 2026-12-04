import { getSettingsDoc } from "@/lib/settings";
import { hashPin, isAdmin, isValidPin, verifyPin } from "@/lib/auth";
import { RateHistoryLog } from "@/models/RateHistoryLog";
import { fail, handle, json } from "@/lib/http";

export async function POST(req: Request) {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    const { currentPin, newPin } = await req.json();
    const doc = await getSettingsDoc();
    if (!isValidPin(currentPin) || !verifyPin(currentPin, doc.adminPinHash)) return fail("Current PIN is wrong", 400);
    if (!isValidPin(newPin)) return fail("New PIN must be exactly 4 digits", 400);
    doc.adminPinHash = hashPin(newPin);
    await doc.save();
    await RateHistoryLog.create({ field: "adminPin", oldValue: "••••", newValue: "•••• (changed)" });
    return json({ ok: true });
  });
}
