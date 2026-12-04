import { getSettingsDoc, toPlain } from "@/lib/settings";
import { isAdmin } from "@/lib/auth";
import { RateHistoryLog } from "@/models/RateHistoryLog";
import { fail, handle, json } from "@/lib/http";

// Free, keyless market rates (updated daily). Only currencies that are NOT
// locked get overwritten; locked ones keep the admin's custom rate.
export async function POST() {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    const doc = await getSettingsDoc();
    const s = toPlain(doc);
    const r = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(s.baseCurrency)}`, { cache: "no-store" });
    const data = await r.json();
    if (!r.ok || data.result !== "success") return fail("Could not fetch live rates right now", 502);
    const market: Record<string, number> = data.rates || {};
    const logs: any[] = [];
    const currencies = s.currencies.map((c) => {
      if (c.code === s.baseCurrency) return { ...c, rate: 1 };
      const live = market[c.code];
      if (!c.locked && typeof live === "number" && live !== c.rate) {
        logs.push({ field: `rate.${c.code}`, oldValue: c.rate, newValue: live, source: "live-sync" });
        return { ...c, rate: live };
      }
      return c;
    });
    doc.set({ currencies });
    await doc.save();
    if (logs.length) await RateHistoryLog.insertMany(logs);
    const marketForOurs = Object.fromEntries(s.currencies.map((c) => [c.code, market[c.code] ?? null]));
    return json({ settings: toPlain(doc), market: marketForOurs, updated: logs.length, asOf: data.time_last_update_utc });
  });
}
