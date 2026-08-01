import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Reversal — U.S. Drug Overdose Deaths, 2015–2026",
  description:
    "The historic decline in U.S. drug overdose deaths, charted with the latest CDC provisional data — the rise, the pandemic surge, the 2023 peak, and the reversal since.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
