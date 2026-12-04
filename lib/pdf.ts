import { formatMoney, round2 } from "./calc";

// Customer PDF. Only customer-facing numbers go in; no costs, markup or profit.
export interface PdfQuote {
  quoteNumber: string;
  createdAt: string | Date;
  customerName?: string;
  projectRef?: string;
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

export async function downloadQuotePdf(q: PdfQuote) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const sym = pdfSymbol(q.currencySymbol, q.currency);
  const m = (base: number) => formatMoney(base * q.exchangeRate, sym);
  const c = q.company || {};
  const accent: [number, number, number] = [30, 64, 175];

  let y = 18;
  let textX = 15;
  if (c.logoDataUrl) {
    try {
      const fmt = c.logoDataUrl.startsWith("data:image/png") ? "PNG" : "JPEG";
      const props = doc.getImageProperties(c.logoDataUrl);
      const h = 18;
      const w = Math.min(45, (props.width / props.height) * h);
      doc.addImage(c.logoDataUrl, fmt, 15, 12, w, h);
      textX = 15 + w + 5;
    } catch {
      /* ignore bad logo */
    }
  }
  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(20);
  doc.text(c.name && c.name !== "Your Company Name" ? c.name : "Italanka Abrasive", textX, y);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(90);
  const lines = [c.address, [c.phone, c.email].filter(Boolean).join("  ·  "), c.vat ? `VAT / Tax No: ${c.vat}` : ""]
    .filter(Boolean)
    .flatMap((l) => doc.splitTextToSize(String(l), 95));
  lines.forEach((l: string, i: number) => doc.text(l, textX, y + 6 + i * 4.5));

  doc.setFont("helvetica", "bold").setFontSize(22).setTextColor(...accent);
  doc.text("QUOTATION", W - 15, 20, { align: "right" });
  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(60);
  doc.text(`Quote No: ${q.quoteNumber}`, W - 15, 27, { align: "right" });
  doc.text(`Date: ${new Date(q.createdAt).toLocaleDateString("en-GB")}`, W - 15, 32, { align: "right" });
  doc.text(`Currency: ${q.currency}`, W - 15, 37, { align: "right" });

  y = Math.max(48, y + 10 + lines.length * 4.5);
  doc.setDrawColor(220).line(15, y, W - 15, y);
  y += 8;
  doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(20).text("Prepared for", 15, y);
  doc.setFont("helvetica", "normal").text(q.customerName || "—", 15, y + 5);
  if (q.projectRef) doc.setTextColor(90).text(`Project: ${q.projectRef}`, 15, y + 10);
  y += 18;

  const area = round2((q.lengthCm * q.heightCm) / 10000);
  const hasDisc = q.discountAmount > 0.000001;
  autoTable(doc, {
    startY: y,
    head: [["Description", "Qty", "Unit price", ...(hasDisc ? ["Discount"] : []), "Net unit", "Amount"]],
    body: [[
      `Item ${q.lengthCm} × ${q.heightCm} cm (${area} m²), ${q.tapeEdges} tape edge${q.tapeEdges === 2 ? "s" : ""}`,
      q.quantity.toLocaleString("en-US"),
      m(q.originalPrice),
      ...(hasDisc ? [`${round2(q.discountPct)}%`] : []),
      m(q.finalPrice),
      m(q.grandTotal),
    ]],
    theme: "striped",
    headStyles: { fillColor: accent, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 0: { cellWidth: 70 } },
    margin: { left: 15, right: 15 },
  });

  y = (doc as any).lastAutoTable.finalY + 10;
  const row = (label: string, value: string, bold = false, color: [number, number, number] = [40, 40, 40]) => {
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(bold ? 12 : 10).setTextColor(...color);
    doc.text(label, W - 80, y);
    doc.text(value, W - 15, y, { align: "right" });
    y += bold ? 8 : 6;
  };
  if (hasDisc) {
    row("Original total", m(q.originalPrice * q.quantity));
    row(`Discount (${round2(q.discountPct)}%)`, `-${m(q.discountAmount * q.quantity)}`, false, [22, 128, 61]);
    doc.setDrawColor(200).line(W - 80, y - 3, W - 15, y - 3);
    y += 2;
  }
  row("Final total", m(q.grandTotal), true, accent);
  if (hasDisc) {
    doc.setFillColor(220, 252, 231).roundedRect(W - 80, y - 4, 65, 9, 2, 2, "F");
    doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(22, 101, 52);
    doc.text(`You save ${m(q.discountAmount * q.quantity)}`, W - 47.5, y + 2, { align: "center" });
    y += 12;
  }

  if (c.quoteFooter) {
    doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(110);
    doc.text(doc.splitTextToSize(c.quoteFooter, W - 30), 15, doc.internal.pageSize.getHeight() - 20);
  }
  doc.save(`${q.quoteNumber}.pdf`);
}
