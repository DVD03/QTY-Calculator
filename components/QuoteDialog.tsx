"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/lib/i18n";
import { COUNTRIES, DEFAULT_COUNTRY, countryName, joinPhone, splitPhone } from "@/lib/countries";

const COUNTRY_KEY = "glx-country";

export type QuoteAction = "download" | "whatsapp" | "share";
export type CustomerInput = { name: string; phone: string; quantity: number };
type Suggestion = { id: string; name: string; phone: string };

interface Props {
  action: QuoteAction;
  busy: boolean;
  onClose: () => void;
  onSubmit: (c: CustomerInput) => void;
}

export default function QuoteDialog({ action, busy, onClose, onSubmit }: Props) {
  const { t, lang } = useT();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [iso, setIso] = useState(DEFAULT_COUNTRY);
  useEffect(() => {
    try { const c = localStorage.getItem(COUNTRY_KEY); if (c && COUNTRIES.some((x) => x.iso === c)) setIso(c); } catch {}
  }, []);
  const changeIso = (c: string) => { setIso(c); try { localStorage.setItem(COUNTRY_KEY, c); } catch {} };
  const countries = useMemo(
    () => COUNTRIES.map((c) => ({ ...c, label: countryName(c.iso, lang) })).sort((a, b) => a.label.localeCompare(b.label, lang)),
    [lang]
  );
  const [qty, setQty] = useState("1");
  const [sugs, setSugs] = useState<Suggestion[]>([]);
  const [showSugs, setShowSugs] = useState(false);
  const [hi, setHi] = useState(-1);
  const [err, setErr] = useState("");
  const picked = useRef("");

  // suggest saved customers while typing the name
  useEffect(() => {
    const q = name.trim();
    if (!q || q === picked.current) { setSugs([]); return; }
    const h = setTimeout(() => {
      api<Suggestion[]>(`/api/customers?q=${encodeURIComponent(q)}`).then((r) => { setSugs(r); setHi(-1); }).catch(() => setSugs([]));
    }, 150);
    return () => clearTimeout(h);
  }, [name]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const pick = (s: Suggestion) => {
    picked.current = s.name;
    setName(s.name);
    if (s.phone) {
      const sp = splitPhone(s.phone);
      if (sp) { changeIso(sp.iso); setPhone(sp.national); } else setPhone(s.phone);
    }
    setSugs([]);
    setShowSugs(false);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr(t("Enter the customer name"));
    if (action === "whatsapp" && phone.replace(/\D/g, "").length < 7) return setErr(t("Enter the customer's WhatsApp number"));
    setErr("");
    onSubmit({ name: name.trim(), phone: joinPhone(iso, phone), quantity: Math.max(1, Math.round(parseFloat(qty) || 1)) });
  };

  const title = action === "whatsapp" ? t("Send quotation on WhatsApp") : action === "share" ? t("Share quotation") : t("Download quotation");
  const go = action === "whatsapp" ? t("Send on WhatsApp") : action === "share" ? t("Share") : t("Download PDF");

  return (
    <div className="modal-wrap" onClick={onClose}>
      <form className="modal qd" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="drawer-head">
          <h2>{title}</h2>
          <button type="button" className="btn ghost sm" onClick={onClose} aria-label={t("Close")}>✕</button>
        </div>
        <div className="qd-body">
          <label className="qd-name">
            {t("Customer name")}
            <input
              value={name} autoFocus autoComplete="off" placeholder={t("Start typing to find a saved customer")}
              onChange={(e) => { setName(e.target.value); setShowSugs(true); picked.current = ""; }}
              onFocus={() => setShowSugs(true)}
              onBlur={() => setTimeout(() => setShowSugs(false), 150)}
              onKeyDown={(e) => {
                if (!sugs.length || !showSugs) return;
                if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(sugs.length - 1, h + 1)); }
                else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
                else if (e.key === "Enter" && hi >= 0) { e.preventDefault(); pick(sugs[hi]); }
              }}
            />
            {showSugs && sugs.length > 0 && (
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
            <span className="label">{action === "whatsapp" ? t("WhatsApp number") : t("Phone number")}</span>
              <div className="phone-row">
                <select value={iso} onChange={(e) => changeIso(e.target.value)} aria-label={t("Country")}>
                  {countries.map((c) => <option key={c.iso} value={c.iso}>{c.label} +{c.dial}</option>)}
                </select>
                <input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="77 123 4567" aria-label={action === "whatsapp" ? t("WhatsApp number") : t("Phone number")} />
              </div>
          </div>
          <label className="qd-qty">
            {t("Quantity")}
            <input type="number" min="1" step="1" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} />
          </label>
          {action === "whatsapp" && <div className="tiny muted">{t("Choose the country, then type the number.")}</div>}
          {err && <div className="small danger-text">{err}</div>}
        </div>
        <div className="btn-row qd-foot">
          <button type="button" className="btn ghost" onClick={onClose}>{t("Cancel")}</button>
          <button className={`btn act ${action === "whatsapp" ? "act-wa" : action === "share" ? "act-share" : "act-pdf"}`} disabled={busy}>{busy ? t("Please wait…") : go}</button>
        </div>
      </form>
    </div>
  );
}
