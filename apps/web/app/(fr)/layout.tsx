import type { Metadata, Viewport } from "next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { INSTRUCTOR_DEMO } from "@/lib/demo";
import { Providers } from "../providers";
import { fontVars } from "../fonts";
import { rootMetadata } from "@/lib/seo";
import "../globals.css";

/** Root layout for the French public site (/fr/…): the server HTML is French with lang="fr-CA". */
export const metadata: Metadata = rootMetadata("fr");

export const viewport: Viewport = {
  themeColor: "#002654",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function FrenchRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr-CA" className={fontVars}>
      <body className="min-h-dvh font-sans">
        <Providers>{children}</Providers>
        {!INSTRUCTOR_DEMO && <SpeedInsights />}
      </body>
    </html>
  );
}
