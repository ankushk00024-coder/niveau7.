import type { Metadata } from "next";
import { Providers } from "./providers";
import { fontVars } from "./fonts";
import { NotFoundView } from "@/components/marketing/NotFoundView";
import "./globals.css";

// Any address that matches no route (the site has one root layout per language, so this page brings its own <html>).
export const metadata: Metadata = { title: "Page not found | Parlé 7", robots: { index: false, follow: true } };

export default function GlobalNotFound() {
  return (
    <html lang="en-CA" className={fontVars}>
      <body className="min-h-dvh font-sans">
        <Providers>
          <NotFoundView />
        </Providers>
      </body>
    </html>
  );
}
