import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Bricolage_Grotesque, Mukta } from "next/font/google";
import { appBaseUrl } from "@/lib/app-url";
import "./globals.css";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["opsz", "wdth"],
  variable: "--font-bricolage",
  display: "swap"
});

const text = Mukta({
  subsets: ["latin", "devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mukta",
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

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  // The theme is a cookie, not an inline script: it lands in the server HTML,
  // so the first paint is already the right theme and there is nothing for
  // React to re-render on the client.
  const stored = (await cookies()).get("aaram-theme")?.value;
  const theme = stored === "dark" || stored === "light" ? stored : undefined;

  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      data-theme={theme}
      className={`${display.variable} ${text.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
