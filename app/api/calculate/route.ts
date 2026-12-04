import { getSettingsDoc, toPlain } from "@/lib/settings";
import { quoteResponse } from "@/lib/quote";
import { isAdmin } from "@/lib/auth";
import { handle, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return handle(async () => {
    const body = await req.json();
    const s = toPlain(await getSettingsDoc());
    return json(quoteResponse(s, body, await isAdmin()));
  });
}
