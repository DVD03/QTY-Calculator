"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/lib/i18n";
import { COUNTRIES, countryName, splitPhone } from "@/lib/countries";

type Suggestion = { id: string; name: string; phone: string };
export type CustomerValue = { customerName: string; customerIso: string; customerPhone: string };

// Customer name (with saved-customer suggestions) + phone with country code.
export default function CustomerFields({ value, onChange }: { value: CustomerValue; onChange: (patch: Partial<CustomerValue>) => void }) {
  const { t, lang } = useT();
  const [sugs, setSugs] = useState<Suggestion[]>([]);
  const [show, setShow] = useState(false);
  const [hi, setHi] = useState(-1);
  const picked = useRef("");
  const countries = useMemo(
    () => COUNTRIES.map((c) => ({ ...c, label: countryName(c.iso, lang) })).sort((a, b) => a.label.localeCompare(b.label, lang)),
    [lang]
  );

  useEffect(() => {
    const q = value.customerName.trim();
    if (!q || q === picked.current || !show) { setSugs([]); return; }
    const h = setTimeout(() => {
      api<Suggestion[]>(`/api/customers?q=${encodeURIComponent(q)}`).then((r) => { setSugs(r); setHi(-1); }).catch(() => setSugs([]));
    }, 150);
    return () => clearTimeout(h);
  }, [value.customerName, show]);

  const pick = (s: Suggestion) => {
    picked.current = s.name;
    const sp = s.phone ? splitPhone(s.phone) : null;
    onChange({ customerName: s.name, ...(sp ? { customerIso: sp.iso, customerPhone: sp.national } : s.phone ? { customerPhone: s.phone } : {}) });
    setSugs([]);
    setShow(false);
  };

  return (
    <div className="row2">
      <label className="qd-name">
        {t("Customer name")}
        <input
          value={value.customerName} autoComplete="off" placeholder={t("Start typing to find a saved customer")}
          onChange={(e) => { picked.current = ""; onChange({ customerName: e.target.value }); setShow(true); }}
          onFocus={() => setShow(true)}
          onBlur={() => setTimeout(() => setShow(false), 150)}
          onKeyDown={(e) => {
            if (!sugs.length || !show) return;
            if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(sugs.length - 1, h + 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
            else if (e.key === "Enter" && hi >= 0) { e.preventDefault(); pick(sugs[hi]); }
          }}
        />
        {show && sugs.length > 0 && (
          <div className="sugs" role="listbox">
            {sugs.map((s, i) => (
              <button type="button" key={s.id} className={`sug ${i === hi ? "on" : ""}`} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(s)}>
                <b>{s.name}</b>{s.phone && <span>{s.phone}</span>}
              </button>
            ))}
          </div>
        )}
      </label>
      <div className="field">
        <span className="label">{t("Phone number")}</span>
        <div className="phone-row">
          <select value={value.customerIso} onChange={(e) => onChange({ customerIso: e.target.value })} aria-label={t("Country")}>
            {countries.map((c) => <option key={c.iso} value={c.iso}>{c.label} +{c.dial}</option>)}
          </select>
          <input type="tel" inputMode="tel" value={value.customerPhone} onChange={(e) => onChange({ customerPhone: e.target.value })} placeholder="331 234 5678" aria-label={t("Phone number")} />
        </div>
      </div>
    </div>
  );
}
