/**
 * Phone number in the international form WhatsApp links need (digits only, with country code).
 * Numbers typed without a country code: 0XXXXXXXXX (10 digits) is treated as Sri Lanka (+94),
 * 3XXXXXXXXX (10 digits) as an Italian mobile (+39).
 */
export function waNumber(raw: string): string {
  const s = String(raw || "").trim();
  if (s.startsWith("+")) return s.replace(/\D/g, "");
  const d = s.replace(/\D/g, "");
  if (d.startsWith("00")) return d.slice(2);
  if (d.length === 10 && d.startsWith("0")) return "94" + d.slice(1);
  if (d.length === 10 && d.startsWith("3")) return "39" + d;
  return d;
}

export const waLink = (phone: string, text: string) => {
  const n = waNumber(phone);
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
};
