import type { Metadata } from "next";
import { Fraunces, Schibsted_Grotesk } from "next/font/google";
import { appBaseUrl } from "@/lib/app-url";
import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap"
});

const text = Schibsted_Grotesk({
  subsets: ["latin"],
  variable: "--font-schibsted",
  display: "swap"
});

export const metadata: Metadata = {
  metadataBase: new URL(appBaseUrl()),
  title: {
    default: "AARAM — Clothing made in Kathmandu",
    template: "%s | AARAM"
  },
  description:
    "Natural fibres, small production runs and pieces made to be worn often. Designed in Kathmandu and delivered across Nepal. Cash on Delivery, eSewa and Khalti accepted.",
  openGraph: {
    title: "AARAM — Clothing made in Kathmandu",
    description:
      "Natural fibres, small production runs and pieces made to be worn often. Delivered across Nepal.",
    type: "website",
    locale: "en_NP"
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${display.variable} ${text.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
