import { dbConnect } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { Supplier } from "@/models/Supplier";
import { fail, handle, json } from "@/lib/http";
import { readCsv, readXlsx } from "@/lib/xlsx";
import { applyImport, rowsToEntries } from "@/lib/supplierImport";

export const dynamic = "force-dynamic";

// Bulk import producers / products / prices from an uploaded .xlsx or .csv file.
export async function POST(req: Request) {
  return handle(async () => {
    if (!(await isAdmin())) return fail("Unauthorized", 401);
    const form = await req.formData();
    const file = form.get("file");
    if (!file || typeof file === "string") return fail("Choose an Excel file");
    if (file.size > 5_000_000) return fail("File is too large (max 5 MB)");
    const buf = Buffer.from(await file.arrayBuffer());
    const name = (file.name || "").toLowerCase();
    let rows: string[][];
    try {
      rows = name.endsWith(".csv") ? readCsv(buf.toString("utf8")) : readXlsx(buf);
    } catch (e: any) {
      return fail(name.endsWith(".xls") ? "Old .xls files are not supported. Save it as .xlsx and try again." : e.message || "Could not read the file");
    }
    const entries = rowsToEntries(rows).slice(0, 5000);
    if (!entries.length) return fail("No producer / product rows found. Use the template format.");
    await dbConnect();
    return json(await applyImport(entries, Supplier));
  });
}
