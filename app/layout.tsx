import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Reversal — U.S. Drug Overdose Deaths, 2015–2026",
  description:
    "A replication and update of the 2021 notebook 'Drug Overdose Deaths during COVID-19': the historic decline in U.S. overdose deaths, charted with the latest CDC provisional data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
