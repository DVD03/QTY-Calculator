import { formatMoney, round2 } from "./calc";
import { makeT, type Lang } from "./i18n";
import { companyWithDefaults } from "./company";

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

const imgCache = new Map<string, Promise<{ data: string; w: number; h: number } | null>>();
function loadImage(url: string) {
  if (!imgCache.has(url)) {
    imgCache.set(url, (async () => {
      try {
        const blob = await (await fetch(url)).blob();
        const data = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(blob); });
        const dim = await new Promise<{ w: number; h: number }>((res, rej) => { const i = new Image(); i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = rej; i.src = data; });
        return { data, ...dim };
      } catch { return null; }
    })());
  }
  return imgCache.get(url)!;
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
  const c = companyWithDefaults(q.company);
  const navy: [number, number, number] = [17, 24, 39];
  const red: [number, number, number] = [220, 38, 38];
  const grey: [number, number, number] = [100, 106, 118];
  const locale = lang === "it" ? "it-IT" : "en-GB";
  const fmtDate = (d: Date) => d.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });

  // ---- Header: both logos ----
  const [ownLogo, partnerLogo] = await Promise.all([
    c.logoDataUrl ? Promise.resolve(null) : loadImage("/logo-pdf.jpg"),
    loadImage("/logo-lombarda.jpg"),
  ]);
  const putImg = (img: { data: string; w: number; h: number }, x: number, y: number, maxW: number, maxH: number, alignRight = false) => {
    const k = Math.min(maxW / img.w, maxH / img.h);
    const w = img.w * k, h = img.h * k;
    const fmt = img.data.startsWith("data:image/png") ? "PNG" : "JPEG";
    doc.addImage(img.data, fmt, alignRight ? x - w : x, y + (maxH - h) / 2, w, h);
  };
  if (c.logoDataUrl) {
    try {
      const p = doc.getImageProperties(c.logoDataUrl);
      putImg({ data: c.logoDataUrl, w: p.width, h: p.height }, L, 10, 70, 22);
    } catch { /* ignore bad logo */ }
  } else if (ownLogo) putImg(ownLogo, L, 10, 70, 22);
  if (partnerLogo) putImg(partnerLogo, R, 8, 40, 26, true);

  doc.setFillColor(...red).rect(L, 37, (R - L) * 0.6, 1.2, "F");
  doc.setFillColor(...navy).rect(L + (R - L) * 0.6, 37, (R - L) * 0.4, 1.2, "F");

  // ---- Company (left) and quotation details (right) ----
  let y = 45;
  doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(...navy).text(safe(c.name), L, y);
  doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...grey);
  const compLines = [
    ...String(c.address || "").split(/\r?\n/),
    c.phone ? `${t("Tel")}: ${c.phone}` : "",
    c.email ? `${t("Email")}: ${c.email}` : "",
    c.vat ? `${t("VAT / Tax No")}: ${c.vat}` : "",
  ].filter((l) => l && l.trim()).flatMap((l) => doc.splitTextToSize(safe(l), 100));
  compLines.forEach((l: string, i: number) => doc.text(l, L, y + 5 + i * 4));

  doc.setFont("helvetica", "bold").setFontSize(22).setTextColor(...red).text(t("QUOTATION"), R, y + 1, { align: "right" });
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
    doc.setFont("helvetica", "normal").setTextColor(...grey).text(`${k}:`, R - 32, y + 8 + i * 5, { align: "right" });
    doc.setFont("helvetica", "bold").setTextColor(...navy).text(safe(v), R, y + 8 + i * 5, { align: "right" });
  });

  y = Math.max(y + 5 + compLines.length * 4, y + 8 + meta.length * 5) + 6;

  // ---- Customer box ----
  const boxH = q.customerPhone ? 20 : 15;
  doc.setFillColor(245, 247, 250).setDrawColor(226, 230, 236).roundedRect(L, y, R - L, boxH, 2, 2, "FD");
  doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...red).text(t("QUOTATION FOR"), L + 4, y + 5.5);
  doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(...navy).text(safe(q.customerName || "-"), L + 4, y + 11);
  if (q.customerPhone) doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...grey).text(`${t("Phone")}: ${safe(q.customerPhone)}`, L + 4, y + 16);
  if (q.projectRef) doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...grey).text(`${t("Project")}: ${safe(q.projectRef)}`, R - 4, y + 11, { align: "right" });
  y += boxH + 7;

  // ---- Items table ----
  const hMm = round2(q.heightCm * 10), lMm = round2(q.lengthCm * 10);
  const area = round2((q.lengthCm * q.heightCm) / 10000);
  const hasDisc = q.discountAmount > 0.000001;
  const desc = `${safe(q.product || t("Abrasive item"))}\n${t("Size")}: ${hMm} × ${lMm} mm (${area} m²)`;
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
