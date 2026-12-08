import { formatMoney, round2 } from "./calc";
import { makeT, type Lang } from "./i18n";
import { companyWithDefaults, sheetCompanyName } from "./company";

// Customer quotation PDF. Only customer-facing numbers go in; no costs, markup or profit.
export interface PdfQuote {
  quoteNumber: string;
  createdAt: string | Date;
  customerName?: string;
  customerPhone?: string;
  projectRef?: string;
  product?: string;
  shareToken?: string;
  lengthCm: number;
  heightCm: number;
  tapeEdges: number;
  quantity: number;
  currency: string;
  currencySymbol: string;
  exchangeRate: number;
  discountPct: number;
  discountAmount: number;
  originalPrice: number;
  finalPrice: number;
  grandTotal: number;
  company?: { name?: string; address?: string; phone?: string; email?: string; vat?: string; logoDataUrl?: string; quoteFooter?: string };
}

// Built-in PDF fonts cover Latin-1 plus €; for other symbols fall back to the ISO code.
const pdfSymbol = (sym: string, code: string) =>
  /^[\x20-\x7E -ÿ€]*$/.test(sym) && sym.trim() ? sym : `${code} `;
// keep text inside the PDF font's character set
const safe = (s: string) => String(s ?? "").replace(/[–—]/g, "-").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x09\x0A\x0D\x20-\x7E -ÿ€]/g, "");

// fetched fresh every time, so a logo changed in Advanced Settings shows straight away
async function loadImage(url: string): Promise<{ data: string; w: number; h: number } | null> {
  try {
    const blob = await (await fetch(url, { cache: "no-store" })).blob();
    const data = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(blob); });
    const dim = await new Promise<{ w: number; h: number }>((res, rej) => { const i = new Image(); i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = rej; i.src = data; });
    return { data, ...dim };
  } catch { return null; }
}

export async function buildQuotePdf(q: PdfQuote, lang: Lang = "en") {
  const t = makeT(lang);
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const L = 15, R = W - 15;
  const sym = pdfSymbol(q.currencySymbol, q.currency);
  const m = (base: number) => formatMoney(base * q.exchangeRate, sym);
  const c0 = companyWithDefaults(q.company);
  // company name without the legal suffix (srl / s.r.l.) on the sheet
  const c = { ...c0, name: sheetCompanyName(c0.name) };
  const navy: [number, number, number] = [17, 24, 39];
  const red: [number, number, number] = [220, 38, 38];
  const grey: [number, number, number] = [100, 106, 118];
  const locale = lang === "it" ? "it-IT" : "en-GB";
  const fmtDate = (d: Date) => d.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });

  // ---- Header: Italy logo on top, Lankan logo below it (left, same size boxes);
  //      title and quotation details on the right ----
  const [lkLogo, itLogo] = await Promise.all([loadImage(`/api/logo/lk?t=${Date.now()}`), loadImage(`/api/logo/it?t=${Date.now()}`)]);
  const LOGO_W = 58, LOGO_H = 18, TOP = 10, GAP = 5;
  // Both logos fill exactly the same box (same width and height). A logo whose shape is far
  // from the box (an unusual upload) is fitted inside it instead, so it is never badly stretched.
  const putImg = (img: { data: string; w: number; h: number }, x: number, y: number, boxW: number, boxH: number) => {
    const fmt = img.data.startsWith("data:image/png") ? "PNG" : "JPEG";
    const ratio = img.w / img.h / (boxW / boxH);
    if (ratio > 0.8 && ratio < 1.25) { doc.addImage(img.data, fmt, x, y, boxW, boxH); return; }
    const k = Math.min(boxW / img.w, boxH / img.h);
    const w = img.w * k, h = img.h * k;
    doc.addImage(img.data, fmt, x + (boxW - w) / 2, y + (boxH - h) / 2, w, h);
  };
  if (itLogo) putImg(itLogo, L, TOP, LOGO_W, LOGO_H);
  if (lkLogo) putImg(lkLogo, L, TOP + LOGO_H + GAP, LOGO_W, LOGO_H);
  const headBottom = TOP + LOGO_H * 2 + GAP;

  doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(0, 0, 0).text(t("CALCULATION SHEET"), R, TOP + 6, { align: "right" });
  const created = new Date(q.createdAt);
  const valid = new Date(created.getTime() + 30 * 86400_000);
  const meta: [string, string][] = [
    [t("Quote No"), q.quoteNumber],
    [t("Date"), fmtDate(created)],
    [t("Valid until"), fmtDate(valid)],
    [t("Currency"), q.currency],
  ];
  doc.setFontSize(9);
  meta.forEach(([k, v], i) => {
    const my = TOP + 15 + i * 5.5;
    doc.setFont("helvetica", "normal").setTextColor(...grey).text(`${k}:`, R - 32, my, { align: "right" });
    doc.setFont("helvetica", "bold").setTextColor(...navy).text(safe(v), R, my, { align: "right" });
  });

  const lineY = headBottom + 5;
  doc.setFillColor(...red).rect(L, lineY, (R - L) * 0.6, 1.2, "F");
  doc.setFillColor(...navy).rect(L + (R - L) * 0.6, lineY, (R - L) * 0.4, 1.2, "F");

  // ---- Company ----
  let y = lineY + 9;
  doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(...navy).text(safe(c.name), L, y);
  doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...grey);
  const compLines = [
    c.phone ? `${t("Tel")}: ${c.phone}` : "",
    c.email ? `${t("Email")}: ${c.email}` : "",
    c.vat ? `${t("VAT / Tax No")}: ${c.vat}` : "",
  ].filter((l) => l && l.trim()).flatMap((l) => doc.splitTextToSize(safe(l), 180));
  compLines.forEach((l: string, i: number) => doc.text(l, L, y + 5 + i * 4));

  y = y + 5 + compLines.length * 4 + 4;

  // ---- Customer box ----
  const boxH = q.customerPhone ? 20 : 15;
  doc.setFillColor(245, 247, 250).setDrawColor(226, 230, 236).roundedRect(L, y, R - L, boxH, 2, 2, "FD");
  doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...red).text(t("PREPARED FOR"), L + 4, y + 5.5);
  doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(...navy).text(safe(q.customerName || "-"), L + 4, y + 11);
  if (q.customerPhone) doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...grey).text(`${t("Phone")}: ${safe(q.customerPhone)}`, L + 4, y + 16);
  if (q.projectRef) doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...grey).text(`${t("Project")}: ${safe(q.projectRef)}`, R - 4, y + 11, { align: "right" });
  y += boxH + 7;

  // ---- Items table ----
  const hMm = round2(q.heightCm * 10), lMm = round2(q.lengthCm * 10);
  const area = round2((q.lengthCm * q.heightCm) / 10000);
  const hasDisc = q.discountAmount > 0.000001;
  const desc = `${safe(q.product || t("Abrasive item"))}\n${t("Size")}: ${hMm} × ${lMm} mm`;
  autoTable(doc, {
    startY: y,
    head: [["#", t("Description"), t("Qty"), t("Unit price"), ...(hasDisc ? [t("Discount")] : []), t("Net unit"), t("Amount")]],
    body: [[
      "1",
      desc,
      q.quantity.toLocaleString(locale),
      m(q.originalPrice),
      ...(hasDisc ? [`${round2(q.discountPct)}%`] : []),
      m(q.finalPrice),
      m(q.grandTotal),
    ]],
    theme: "grid",
    headStyles: { fillColor: navy, textColor: 255, fontSize: 9, fontStyle: "bold", halign: "center" },
    bodyStyles: { fontSize: 9, textColor: [30, 30, 30], cellPadding: 3, valign: "middle" },
    styles: { lineColor: [226, 230, 236], lineWidth: 0.2 },
    columnStyles: {
      0: { cellWidth: 8, halign: "center" },
      1: { cellWidth: hasDisc ? 62 : 74 },
      2: { halign: "center" },
      3: { halign: "right" },
      ...(hasDisc ? { 4: { halign: "center" }, 5: { halign: "right" }, 6: { halign: "right", fontStyle: "bold" } } : { 4: { halign: "right" }, 5: { halign: "right", fontStyle: "bold" } }),
    },
    margin: { left: L, right: 15 },
  });

  // ---- Totals ----
  y = (doc as any).lastAutoTable.finalY + 8;
  const tx = R - 78;
  const row = (label: string, value: string, color: [number, number, number] = [40, 40, 40]) => {
    doc.setFont("helvetica", "normal").setFontSize(9.5).setTextColor(...color);
    doc.text(label, tx, y);
    doc.text(value, R, y, { align: "right" });
    y += 6;
  };
  row(t("Subtotal"), m(q.originalPrice * q.quantity));
  if (hasDisc) row(`${t("Discount")} (${round2(q.discountPct)}%)`, `-${m(q.discountAmount * q.quantity)}`, [22, 128, 61]);
  y += 1;
  doc.setFillColor(...navy).roundedRect(tx - 3, y - 5, R - tx + 3, 10, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold").setFontSize(11.5).setTextColor(255).text(t("TOTAL"), tx, y + 1.5);
  doc.text(m(q.grandTotal), R - 2, y + 1.5, { align: "right" });
  y += 11;
  if (hasDisc) {
    doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(22, 101, 52);
    doc.text(t("You save {v}", { v: m(q.discountAmount * q.quantity) }), R, y, { align: "right" });
    y += 6;
  }

  // ---- Terms and signature ----
  y = Math.max(y + 4, (doc as any).lastAutoTable.finalY + 40);
  doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(...navy).text(t("Terms & notes"), L, y);
  doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...grey);
  const terms = [
    c.quoteFooter || t("Prices valid for 30 days from the quote date."),
    t("Prices are per item in {c}.", { c: q.currency }),
  ].flatMap((l) => doc.splitTextToSize(safe(l), 110));
  terms.forEach((l: string, i: number) => doc.text(l, L, y + 5 + i * 4));

  const sy = y + 22;
  doc.setDrawColor(180).line(R - 60, sy, R, sy);
  doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...grey).text(t("Authorised signature"), R - 30, sy + 4.5, { align: "center" });

  doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(...red).text(t("Thank you for your business!"), L, sy + 4.5);

  // ---- Footer ----
  doc.setFillColor(...navy).rect(0, H - 12, W, 12, "F");
  doc.setFillColor(...red).rect(0, H - 12, W, 0.8, "F");
  doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(255);
  doc.text(safe([c.name, c.phone, c.email].filter(Boolean).join("   |   ")), W / 2, H - 5, { align: "center" });

  return { doc, filename: `${q.quoteNumber}.pdf` };
}

export async function downloadQuotePdf(q: PdfQuote, lang: Lang = "en") {
  const { doc, filename } = await buildQuotePdf(q, lang);
  doc.save(filename);
}

export async function quotePdfFile(q: PdfQuote, lang: Lang = "en") {
  const { doc, filename } = await buildQuotePdf(q, lang);
  return new File([doc.output("blob")], filename, { type: "application/pdf" });
}
