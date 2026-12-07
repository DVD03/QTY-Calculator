// The two logos on the calculation sheet (PDF + customer page). Uploads replace the defaults.
export const SHEET_LOGOS = {
  lk: { field: "sheetLogoLk", fallback: "/logo-pdf.jpg" },
  it: { field: "sheetLogoIt", fallback: "/logo-italy.jpg" },
} as const;
export type SheetLogoSlot = keyof typeof SHEET_LOGOS;
export const isSlot = (s: string): s is SheetLogoSlot => s === "lk" || s === "it";
