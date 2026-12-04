import { dbConnect } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { RateHistoryLog } from "@/models/RateHistoryLog";
import { fail, handle, json } from "@/lib/http";

export const dynamic = "force-dynamic";
export async function GET() {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    await dbConnect();
    const logs = await RateHistoryLog.find().sort({ createdAt: -1 }).limit(200).lean();
    return json(logs);
  });
}
