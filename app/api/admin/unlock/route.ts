import { NextResponse } from "next/server";
import { getSettingsDoc } from "@/lib/settings";
import {
  ADMIN_COOKIE, clearPinFailures, createSessionToken, isValidPin, pinLockedFor, recordPinFailure,
  sessionCookieOptions, verifyPin,
} from "@/lib/auth";
import { fail, handle } from "@/lib/http";

export async function POST(req: Request) {
  return handle(async () => {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    const wait = pinLockedFor(ip);
    if (wait) return fail(`Too many attempts. Try again in ${wait}s.`, 429);
    const { pin } = await req.json();
    const doc = await getSettingsDoc();
    if (!isValidPin(pin) || !verifyPin(pin, doc.adminPinHash)) {
      recordPinFailure(ip);
      return fail("Wrong PIN", 401);
    }
    clearPinFailures(ip);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(ADMIN_COOKIE, createSessionToken(), sessionCookieOptions);
    return res;
  });
}
