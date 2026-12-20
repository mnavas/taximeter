import type { Metadata } from "next";
// Archivo (weight and width axes) for titles and big numbers, Geist for reading,
// Geist Mono for meter digits, plates and codes. Bundled, not fetched from Google:
// the Docker build has no access to fonts.googleapis.com.
import "@fontsource-variable/archivo/standard.css";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "Taximeter",
  description: "Self-hosted taxi dispatch, metering, and fleet monitoring.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
