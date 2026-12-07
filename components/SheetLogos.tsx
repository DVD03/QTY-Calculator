"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/lib/i18n";

// Shrink big images in the browser before upload (keeps PNG transparency).
async function toDataUrl(file: File): Promise<string> {
  const src = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); });
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const k = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  const g = c.getContext("2d")!;
  const png = file.type === "image/png";
  if (!png) { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); }
  g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL(png ? "image/png" : "image/jpeg", 0.9);
}

const SLOTS = [
  { slot: "lk", label: "Lankan logo", hint: "Left side of the calculation sheet" },
  { slot: "it", label: "Italy logo", hint: "Right side of the calculation sheet" },
] as const;

export default function SheetLogos() {
  const { t } = useT();
  const [ver, setVer] = useState(() => Date.now());
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  const upload = async (slot: string, file?: File) => {
    if (!file) return;
    if (!/^image\/(png|jpeg)$/.test(file.type)) return setMsg(t("Use a PNG or JPG image"));
    setBusy(slot); setMsg("");
    try {
      await api("/api/admin/logos", { method: "PUT", body: { slot, dataUrl: await toDataUrl(file) } });
      setVer(Date.now());
      setMsg(t("Logo updated"));
    } catch (e: any) { setMsg(e.message); } finally { setBusy(""); }
  };
  const reset = async (slot: string) => {
    setBusy(slot); setMsg("");
    try { await api("/api/admin/logos", { method: "PUT", body: { slot, dataUrl: "" } }); setVer(Date.now()); setMsg(t("Logo reset to default")); }
    catch (e: any) { setMsg(e.message); } finally { setBusy(""); }
  };

  return (
    <div className="sheet-logos">
      <h3>{t("Calculation sheet logos")}</h3>
      <p className="muted small" style={{ marginTop: 0 }}>{t("Changes apply straight away to every calculation sheet PDF. Both logos are shown at the same size.")}</p>
      <div className="row2">
        {SLOTS.map((s) => (
          <div className="logo-slot" key={s.slot}>
            <b>{t(s.label)}</b>
            <span className="tiny muted">{t(s.hint)}</span>
            <div className="logo-box"><img src={`/api/logo/${s.slot}?v=${ver}`} alt={t(s.label)} /></div>
            <div className="btn-row" style={{ marginTop: 0 }}>
              <label className="btn sm" style={{ cursor: "pointer" }}>
                {busy === s.slot ? t("Please wait…") : t("Change")}
                <input type="file" hidden accept="image/png,image/jpeg" onChange={(e) => { upload(s.slot, e.target.files?.[0]); e.target.value = ""; }} />
              </label>
              <button className="btn ghost sm" disabled={!!busy} onClick={() => reset(s.slot)}>{t("Default")}</button>
            </div>
          </div>
        ))}
      </div>
      {msg && <div className="small muted">{msg}</div>}
    </div>
  );
}
