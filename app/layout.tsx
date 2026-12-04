import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GLX Calculator",
  description: "Costing, pricing and quotation calculator",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
