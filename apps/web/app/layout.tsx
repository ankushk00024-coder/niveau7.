import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Providers } from "./providers";
import "./globals.css";

// Fonts ship with the app (OFL): builds never depend on a Google Fonts download, and pages make no third-party font request.
const quicksand = localFont({ src: "./fonts/quicksand-latin.woff2", weight: "300 700", variable: "--font-quicksand", display: "swap" });
const geistMono = localFont({ src: "./fonts/geist-mono-latin.woff2", weight: "100 900", variable: "--font-geist-mono", display: "swap" });

const SITE = "https://www.parle7.com";
const HEADLINE = "Parlé 7 — The shortest path to NCLC 7 and Canadian PR";
const DESCRIPTION =
  "Prepare for TEF Canada and TCF Canada with an AI examiner. Find your French level in 2 minutes, practise the skill that holds your score back and reach NCLC 7 for Canadian PR. Start free.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: HEADLINE, template: "%s | Parlé 7" },
  description: DESCRIPTION,
  applicationName: "Parlé 7",
  appleWebApp: { capable: true, title: "Parlé 7", statusBarStyle: "default" },
  openGraph: { type: "website", siteName: "Parlé 7", title: HEADLINE, description: DESCRIPTION, url: SITE, locale: "en_CA", alternateLocale: ["fr_CA"] },
  twitter: { card: "summary_large_image", title: HEADLINE, description: DESCRIPTION },
};

export const viewport: Viewport = {
  themeColor: "#002654",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // lets the phone bars respect the notch / home indicator (env(safe-area-inset-*))
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${quicksand.variable} ${geistMono.variable}`}>
      <body className="min-h-dvh font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
