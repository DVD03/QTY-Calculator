"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/lib/i18n";
import Icon from "./Icon";
import { COUNTRIES, DEFAULT_COUNTRY, countryName, joinPhone, splitPhone } from "@/lib/countries";

type Row = { iso: string; national: string };
const toRow = (full: string): Row => { const sp = splitPhone(full); return sp ? sp : { iso: DEFAULT_COUNTRY, national: full.replace(/^\+/, "") }; };
const toFull = (r: Row) => joinPhone(r.iso, r.national);

const OWNER = "+39 331 999 1293";

/**
 * Pick the WhatsApp number the calculation sheet goes to. The owner's number is the saved default;
 * numbers can be edited or added here and the list is saved for next time.
 */
export default function SendDialog({ onClose, onSend }: { onClose: () => void; onSend: (number: string, win: Window | null) => Promise<void> }) {
  const { t, lang } = useT();
  const countries = useMemo(
    () => COUNTRIES.map((c) => ({ ...c, label: countryName(c.iso, lang) })).sort((a, b) => a.label.localeCompare(b.label, lang)),
    [lang]
  );
  const [nums, setNums] = useState<Row[]>([toRow(OWNER)]);
  const [saved, setSaved] = useState<string[]>([OWNER]);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    api<string[]>("/api/share-numbers").then((l) => { if (l.length) { setNums(l.map(toRow)); setSaved(l); } }).catch(() => {});
  }, []);

  const edit = (i: number, patch: Partial<Row>) => setNums((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const remove = (i: number) => {
    setNums((l) => l.filter((_, j) => j !== i));
    setSel((s) => (s > i ? s - 1 : s === i ? 0 : s));
  };
  const add = () => { setNums((l) => [...l, { iso: DEFAULT_COUNTRY, national: "" }]); setSel(nums.length); };

  const send = async () => {
    const number = nums[sel] ? toFull(nums[sel]) : "";
    if (number.replace(/\D/g, "").length < 6) { setErr(t("Enter a valid phone number with country code")); return; }
    const win = window.open("about:blank", "_blank"); // inside the click, so pop-up blockers allow it
    setBusy(true);
    setErr("");
    try {
      const list = nums.map(toFull).filter((n) => n.replace(/\D/g, "").length >= 6);
      if (JSON.stringify(list) !== JSON.stringify(saved)) await api("/api/share-numbers", { method: "PUT", body: { numbers: list } }).catch(() => {});
      await onSend(number, win);
      onClose();
    } catch (e: any) {
      win?.close();
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="send-back" onClick={onClose}>
      <div className="send-dlg" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t("Send on WhatsApp")}>
        <h3>{t("Send on WhatsApp")}</h3>
        <p className="tiny muted" style={{ marginTop: 0 }}>{t("Choose the number. You can edit it or add another one; the list is saved.")}</p>
        <div className="send-nums">
          {nums.map((n, i) => (
            <div className={`send-num ${sel === i ? "on" : ""}`} key={i}>
              <input type="radio" name="send-num" checked={sel === i} onChange={() => setSel(i)} aria-label={toFull(n)} />
              <select value={n.iso} onFocus={() => setSel(i)} onChange={(e) => edit(i, { iso: e.target.value })} aria-label={t("Country")}>
                {countries.map((c) => <option key={c.iso} value={c.iso}>{c.label} +{c.dial}</option>)}
              </select>
              <input type="tel" inputMode="tel" value={n.national} onFocus={() => setSel(i)} onChange={(e) => edit(i, { national: e.target.value })} placeholder="331 999 1293" autoFocus={!n.national} />
              {i === 0 && <span className="tag">{t("Owner")}</span>}
              {nums.length > 1 && <button type="button" className="btn ghost sm" onClick={() => remove(i)} aria-label={t("Remove")}>✕</button>}
            </div>
          ))}
        </div>
        <button type="button" className="btn ghost sm" onClick={add}>+ {t("Add number")}</button>
        {err && <div className="danger small">{err}</div>}
        <div className="send-foot">
          <button className="btn ghost" onClick={onClose} disabled={busy}>{t("Cancel")}</button>
          <button className="btn act act-wa" onClick={send} disabled={busy}><Icon name="wa" />{busy ? t("Please wait…") : t("Send")}</button>
        </div>
      </div>
    </div>
  );
}
