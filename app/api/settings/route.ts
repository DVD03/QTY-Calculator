import { getSettingsDoc, publicSettings, toPlain } from "@/lib/settings";
import { handle, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => json(publicSettings(toPlain(await getSettingsDoc()))));
}
