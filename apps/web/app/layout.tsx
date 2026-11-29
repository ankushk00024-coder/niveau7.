import type { Metadata, Viewport } from "next";
import { Geist_Mono, Quicksand } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const quicksand = Quicksand({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-quicksand", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Parlé 7 — The shortest path to NCLC 7 and Canadian PR",
  description: "Find your French level in 2 minutes, practise TEF and TCF Canada at your level with an AI examiner, and know when you’re ready to book.",
  applicationName: "Parlé 7",
};

export const viewport: Viewport = {
  themeColor: "#002654",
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
