import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sobar Energia · Carichi biogas",
  description: "Registro dei carichi dell'impianto biogas Sobar Energia.",
  icons: { icon: "/logo-franchina.png", apple: "/icona-180.png" },
  appleWebApp: { capable: true, title: "Sobar", statusBarStyle: "black" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b1c45",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body className="min-h-screen antialiased">{children}</body>
      <Script
        src="https://umami.bitora.it/script.js"
        data-website-id="ea6a2514-17b1-43a6-bb7b-a241b99e5fb4"
        data-domains="sobarfranchina.bitora.it"
        data-exclude-search="true"
        strategy="afterInteractive"
      />
    </html>
  );
}
