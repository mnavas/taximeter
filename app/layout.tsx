import { officeTx } from "@/lib/lang";
import type { Metadata } from "next";
// Archivo (weight and width axes) for titles and big numbers, Geist for reading,
// Geist Mono for meter digits, plates and codes. Bundled, not fetched from Google:
// the Docker build has no access to fonts.googleapis.com.
import "@fontsource-variable/archivo/standard.css";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";
import { getLang } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const tx = await officeTx();
  return {
    title: "Taximeter",
    description: tx("Despacho, taxímetro y control de flota en tu propio servidor.", "Dispatch, meter and fleet control on your own server."),
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={await getLang()} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
