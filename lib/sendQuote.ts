import { formatMoney } from "./calc";
import { companyWithDefaults } from "./company";
import { downloadQuotePdf, quotePdfFile, type PdfQuote } from "./pdf";
import { waLink } from "./phone";
import { makeT, type Lang } from "./i18n";

export type SendAction = "download" | "whatsapp" | "share";

export const canShareFiles = () => {
  try {
    return typeof navigator !== "undefined" && !!navigator.canShare && navigator.canShare({ files: [new File(["x"], "x.pdf", { type: "application/pdf" })] });
  } catch {
    return false;
  }
};

/** Customer link to view / download the quotation (works for customers once the app is on a public address). */
export const quoteLink = (q: PdfQuote, lang?: Lang) =>
  q.shareToken && typeof window !== "undefined" ? `${window.location.origin}/q/${q.shareToken}${lang === "it" ? "?lang=it" : ""}` : "";

export function waMessage(q: PdfQuote, lang: Lang) {
  const t = makeT(lang);
  const co = companyWithDefaults(q.company);
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const link = quoteLink(q, lang);
  return t(link ? "WA_MESSAGE_LINK" : "WA_MESSAGE", {
    link,
    name: q.customerName || "",
    no: q.quoteNumber,
    company: co.name,
    item: q.product || t("Abrasive item"),
    size: `${r2(q.heightCm * 10)} × ${r2(q.lengthCm * 10)} mm`,
    qty: q.quantity,
    total: formatMoney(q.grandTotal * q.exchangeRate, q.currencySymbol),
  });
}

/**
 * Deliver a saved quotation. For WhatsApp, open the tab with `window.open` inside the click
 * (before any await) and pass it as waWin, otherwise pop-up blockers stop it.
 */
/** Open a tab now, inside the click, when the action will need one later (pop-up blockers). */
export const preOpenWindow = (action: SendAction) =>
  action === "whatsapp" || (action === "share" && !canShareFiles()) ? window.open("about:blank", "_blank") : null;

/**
 * Deliver a saved quotation directly:
 *  download -> PDF file is downloaded
 *  whatsapp -> customer's WhatsApp chat opens with the message and the view / download link of the PDF
 *  share    -> the phone / computer share menu opens with the PDF file (falls back to opening the PDF)
 */
export async function sendQuote(action: SendAction, q: PdfQuote, lang: Lang, win?: Window | null) {
  const t = makeT(lang);
  const go = (url: string) => { if (win && !win.closed) win.location.href = url; else window.open(url, "_blank"); };
  if (action === "download") return downloadQuotePdf(q, lang);
  if (action === "whatsapp") return go(waLink(q.customerPhone || "", waMessage(q, lang)));
  // share
  const file = await quotePdfFile(q, lang);
  if (canShareFiles()) {
    try {
      await navigator.share({ files: [file], title: `${t("QUOTATION")} ${q.quoteNumber}` });
      return;
    } catch (e: any) {
      if (e?.name === "AbortError") return;
    }
  }
  go(URL.createObjectURL(file));
}

/** Phones and tablets (iPadOS reports itself as a Mac with touch). */
export const isMobileDevice = () => {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform || ""));
};

