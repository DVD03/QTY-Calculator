// Company details from the business card; used when the saved settings still hold placeholders.
export const COMPANY_DEFAULTS = {
  name: "Italanka Abrasive (Pvt) Ltd",
  address: "No 218/37, Walpita, Batawala, Padukka, Sri Lanka\nVia Caravaggio 31, 20851 Lissone (MB), Italy",
  phone: "+39 331 999 1293  /  011 283 0005",
  email: "",
  vat: "",
  logoDataUrl: "",
  quoteFooter: "Prices valid for 30 days from the quote date.",
};

const PLACEHOLDERS = new Set(["your company name", "street, city, country", "+00 000 000 000", "sales@example.com"]);

type Company = Partial<typeof COMPANY_DEFAULTS>;

export function companyWithDefaults(c: Company | undefined): typeof COMPANY_DEFAULTS {
  const pick = (k: keyof typeof COMPANY_DEFAULTS) => {
    const v = String(c?.[k] ?? "").trim();
    if (!v) return k === "name" ? COMPANY_DEFAULTS.name : "";
    return PLACEHOLDERS.has(v.toLowerCase()) ? COMPANY_DEFAULTS[k] : v;
  };
  return {
    name: pick("name"),
    address: pick("address"),
    phone: pick("phone"),
    email: String(c?.email ?? "").trim() === "sales@example.com" ? "" : String(c?.email ?? "").trim(),
    vat: String(c?.vat ?? "").trim(),
    logoDataUrl: String(c?.logoDataUrl ?? ""),
    quoteFooter: String(c?.quoteFooter ?? "").trim() || COMPANY_DEFAULTS.quoteFooter,
  };
}

/** Company name as shown on the calculation sheet: legal suffixes ("srl", "S.r.l.", "(Pvt) Ltd") are left out. */
export const sheetCompanyName = (name: string) =>
  name
    .replace(/[\s,]*\bs\.?\s?r\.?\s?l\b\.?/gi, "")
    .replace(/[\s,]*\(?\s*\bpvt\b\.?\s*\)?\s*\bltd\b\.?/gi, "")
    .replace(/[\s,]*\bltd\b\.?/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim() || name;
