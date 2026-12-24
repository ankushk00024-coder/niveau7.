import type { Metadata, Viewport } from "next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { INSTRUCTOR_DEMO } from "@/lib/demo";
import { Providers } from "../providers";
import { fontVars } from "../fonts";
import { rootMetadata } from "@/lib/seo";
import "../globals.css";

/** Root layout for English public pages and the whole app (learner, staff, consultants). French pages have their own root. */
export const metadata: Metadata = rootMetadata("en");

export const viewport: Viewport = {
  themeColor: "#002654",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // lets the phone bars respect the notch / home indicator (env(safe-area-inset-*))
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-CA" className={fontVars}>
      <body className="min-h-dvh font-sans">
        <Providers>{children}</Providers>
        {!INSTRUCTOR_DEMO && <SpeedInsights />}
      </body>
    </html>
  );
}
