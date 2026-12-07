// ISO country code -> international dialling code. Country names come from the browser (Intl.DisplayNames),
// so they follow the selected language.
const RAW =
  "AF93 AL355 DZ213 AS1684 AD376 AO244 AI1264 AG1268 AR54 AM374 AW297 AU61 AT43 AZ994 BS1242 BH973 BD880 BB1246 BY375 BE32 BZ501 BJ229 " +
  "BM1441 BT975 BO591 BA387 BW267 BR55 BN673 BG359 BF226 BI257 KH855 CM237 CA1 CV238 KY1345 CF236 TD235 CL56 CN86 CO57 KM269 CG242 CD243 " +
  "CK682 CR506 CI225 HR385 CU53 CW599 CY357 CZ420 DK45 DJ253 DM1767 DO1809 EC593 EG20 SV503 GQ240 ER291 EE372 SZ268 ET251 FK500 FO298 FJ679 " +
  "FI358 FR33 GF594 PF689 GA241 GM220 GE995 DE49 GH233 GI350 GR30 GL299 GD1473 GP590 GU1671 GT502 GG44 GN224 GW245 GY592 HT509 HN504 HK852 " +
  "HU36 IS354 IN91 ID62 IR98 IQ964 IE353 IM44 IL972 IT39 JM1876 JP81 JE44 JO962 KZ7 KE254 KI686 XK383 KW965 KG996 LA856 LV371 LB961 LS266 " +
  "LR231 LY218 LI423 LT370 LU352 MO853 MG261 MW265 MY60 MV960 ML223 MT356 MH692 MQ596 MR222 MU230 YT262 MX52 FM691 MD373 MC377 MN976 ME382 " +
  "MS1664 MA212 MZ258 MM95 NA264 NR674 NP977 NL31 NC687 NZ64 NI505 NE227 NG234 KP850 MK389 NO47 OM968 PK92 PW680 PS970 PA507 PG675 PY595 PE51 " +
  "PH63 PL48 PT351 PR1787 QA974 RE262 RO40 RU7 RW250 KN1869 LC1758 VC1784 WS685 SM378 ST239 SA966 SN221 RS381 SC248 SL232 SG65 SX1721 SK421 " +
  "SI386 SB677 SO252 ZA27 KR82 SS211 ES34 LK94 SD249 SR597 SE46 CH41 SY963 TW886 TJ992 TZ255 TH66 TL670 TG228 TO676 TT1868 TN216 TR90 TM993 " +
  "TC1649 TV688 UG256 UA380 AE971 GB44 US1 UY598 UZ998 VU678 VA39 VE58 VN84 VG1284 VI1340 YE967 ZM260 ZW263";

export type Country = { iso: string; dial: string };
export const COUNTRIES: Country[] = RAW.split(/\s+/).map((s) => ({ iso: s.slice(0, 2), dial: s.slice(2) }));

export const DEFAULT_COUNTRY = "IT";

export function countryName(iso: string, lang: string) {
  try {
    return new Intl.DisplayNames([lang === "it" ? "it" : "en"], { type: "region" }).of(iso) || iso;
  } catch {
    return iso;
  }
}

/** Split "+39 331 ..." into its country and the rest. Longest dialling code wins; +1 and +44 prefer US / GB. */
export function splitPhone(full: string): { iso: string; national: string } | null {
  const s = String(full || "").trim();
  if (!s.startsWith("+")) return null;
  const d = s.replace(/\D/g, "");
  const prefer: Record<string, string> = { "1": "US", "44": "GB", "7": "RU", "39": "IT", "61": "AU", "262": "RE", "590": "GP", "599": "CW" };
  for (let len = 4; len >= 1; len--) {
    const code = d.slice(0, len);
    const hits = COUNTRIES.filter((c) => c.dial === code);
    if (hits.length) {
      const iso = prefer[code] && hits.some((h) => h.iso === prefer[code]) ? prefer[code] : hits[0].iso;
      return { iso, national: s.replace(/^\+\s*/, "").replace(new RegExp(`^${code.split("").join("\\D*")}\\D*`), "").trim() };
    }
  }
  return null;
}

/** "+<dial> <national>" with the national trunk 0 removed (Italy keeps it: Italian landlines start with 0). */
export function joinPhone(iso: string, national: string) {
  const c = COUNTRIES.find((x) => x.iso === iso);
  const n = String(national || "").trim();
  if (!n) return "";
  if (n.startsWith("+")) return n;
  if (!c) return n;
  const clean = c.iso === "IT" || c.iso === "VA" || c.iso === "SM" ? n : n.replace(/^0+/, "");
  return `+${c.dial} ${clean}`;
}
