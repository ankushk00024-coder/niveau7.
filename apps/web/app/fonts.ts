import localFont from "next/font/local";

// Fonts ship with the app (OFL): builds never depend on a Google Fonts download, and pages make no third-party font request.
const quicksand = localFont({ src: "./fonts/quicksand-latin.woff2", weight: "300 700", variable: "--font-quicksand", display: "swap" });
const geistMono = localFont({ src: "./fonts/geist-mono-latin.woff2", weight: "100 900", variable: "--font-geist-mono", display: "swap" });

export const fontVars = `${quicksand.variable} ${geistMono.variable}`;
