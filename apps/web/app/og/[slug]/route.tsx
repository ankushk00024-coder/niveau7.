import { ImageResponse } from "next/og";
import { BRAND, BRAND_TRANSFORM, ICON_VIEWBOX, PATHS, WORDMARK_VIEWBOX } from "@/lib/brand/artwork";

/** Route-specific social images (audit B2): /og/pricing, /og/pricing-fr, /og/crs, /og/accuracy… 1200×630, brand colours only. */
const CARDS: Record<string, { kicker: string; title: string; line: string }> = {
  pricing: { kicker: "Pricing", title: "TEF & TCF Canada prep from $0", line: "Free · Premium $29 CAD/month · Pro $59 CAD/month" },
  "pricing-fr": { kicker: "Tarifs", title: "Préparation TEF et TCF Canada dès 0 $", line: "Gratuit · Premium 29 $ CA/mois · Pro 59 $ CA/mois" },
  crs: { kicker: "Free CRS calculator", title: "What is French worth to your CRS score?", line: "Up to 50 extra Express Entry points at NCLC 7" },
  "crs-fr": { kicker: "Calculateur CRS gratuit", title: "Que vaut le français pour votre score CRS ?", line: "Jusqu’à 50 points Entrée express de plus au NCLC 7" },
  accuracy: { kicker: "Accuracy report", title: "How accurate are our AI scores?", line: "Compared with certified examiners and real TEF/TCF Canada results" },
  "accuracy-fr": { kicker: "Rapport de précision", title: "Nos notes IA sont-elles justes ?", line: "Comparées aux examinateurs certifiés et aux vrais résultats" },
};

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(CARDS).map((slug) => ({ slug }));

const svg = (viewBox: string, paths: { d: string; fill: string }[]) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${paths.map((p) => `<path transform="${BRAND_TRANSFORM}" fill="${p.fill}" d="${p.d}"/>`).join("")}</svg>`,
  )}`;

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const card = CARDS[(await params).slug];
  if (!card) return new Response("Not found", { status: 404 });
  const icon = svg(ICON_VIEWBOX, [PATHS.blue, PATHS.red, PATHS.seven].map((d) => ({ d, fill: BRAND.white })));
  const word = svg(WORDMARK_VIEWBOX, [{ d: PATHS.word, fill: BRAND.white }]);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: BRAND.frenchBlue, color: "#fff", padding: "64px 72px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={icon} width={110} height={70} alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={word} width={226} height={60} alt="" />
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 34, opacity: 0.75 }}>{card.kicker}</div>
          <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.05, marginTop: 14, letterSpacing: -1.5 }}>{card.title}</div>
          <div style={{ width: 180, height: 12, background: BRAND.signalRed, borderRadius: 6, marginTop: 30 }} />
        </div>
        <div style={{ fontSize: 32, opacity: 0.85 }}>{card.line}</div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
