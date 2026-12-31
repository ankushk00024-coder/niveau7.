/**
 * Titles and descriptions for every public page in both languages (audit B1–B3, E2). Titles carry no brand: the root template
 * adds " | Parlé 7". Descriptions stay within 155 characters (checked in seo.test.ts).
 */
import type { Metadata } from "next";
import { buildMetadata } from "./seo";
import type { Locale } from "./routes";

type Copy = { title: string; description: string; absoluteTitle?: boolean };
export const PAGE_COPY: Record<string, { en: Copy; fr: Copy; image?: string }> = {
  home: {
    en: {
      title: "Parlé 7: TEF & TCF Canada prep, the shortest path to NCLC 7",
      absoluteTitle: true,
      description: "The shortest path to NCLC 7 and Canadian PR. Practise TEF & TCF Canada with an AI examiner and find your French level in 2 minutes. Start free.",
    },
    fr: {
      title: "Parlé 7 : préparation TEF et TCF Canada, le chemin vers le NCLC 7",
      absoluteTitle: true,
      description: "Le chemin le plus court vers le NCLC 7 et la RP au Canada. Pratiquez le TEF et le TCF Canada avec un examinateur IA. Gratuit pour commencer.",
    },
  },
  crs: {
    en: { title: "CRS calculator: French points for Express Entry", description: "Free CRS calculator: see how many Express Entry points NCLC 7 in French can add to your score, and what it takes to get there." },
    fr: { title: "Calculateur CRS : points pour le français (Entrée express)", description: "Calculateur CRS gratuit : voyez combien de points Entrée express le NCLC 7 en français peut ajouter à votre score, et comment y arriver." },
    image: "/og/crs",
  },
  pricing: {
    en: { title: "Pricing: TEF & TCF Canada Prep from $0", description: "Start free. Premium $29 CAD/month or $99/year opens every practice feature; Pro $59 CAD/month adds full mock tests and PDF question packs. Cancel any time." },
    fr: { title: "Tarifs : préparation TEF et TCF Canada dès 0 $", description: "Gratuit pour commencer. Premium 29 $ CA/mois ouvre toute la pratique ; Pro 59 $ CA/mois ajoute les examens blancs complets et les PDF. Sans engagement." },
    image: "/og/pricing",
  },
  accuracy: {
    en: { title: "AI Scoring Accuracy Report: TEF & TCF Canada", description: "How Parlé 7 AI scores compare with certified examiners and real TEF/TCF Canada results, with the limits we know about." },
    fr: { title: "Rapport de précision de la notation IA : TEF et TCF Canada", description: "Nos notes IA comparées aux examinateurs certifiés et aux vrais résultats du TEF et du TCF Canada, avec leurs limites connues." },
    image: "/og/accuracy",
  },
  results: {
    en: { title: "Verified TEF & TCF Canada Results", description: "Real TEF Canada and TCF Canada results from Parlé 7 learners, checked against their certificates. Verified, opt-in and never cherry-picked." },
    fr: { title: "Résultats TEF et TCF Canada vérifiés", description: "De vrais résultats au TEF Canada et au TCF Canada d’apprenants Parlé 7, vérifiés sur leur attestation. Publiés avec accord, jamais triés." },
  },
  consultants: {
    en: { title: "TEF/TCF Prep for Immigration Consultants", description: "Give your clients a TEF and TCF Canada coach under your brand: seats, consent-based progress dashboards and reports for RCICs and firms." },
    fr: { title: "Préparation TEF/TCF pour consultants en immigration", description: "Offrez à vos clients un coach TEF et TCF Canada à votre image : places, tableau de progrès avec consentement et rapports pour CRIC et cabinets." },
  },
  teach: {
    en: { title: "Teach French. Earn from every learner you help.", description: "French teachers worldwide: offer one-on-one sessions and courses to learners preparing for TEF and TCF Canada. Free to apply, every application reviewed." },
    fr: { title: "Enseignez le français. Gagnez avec chaque apprenant que vous aidez.", description: "Professeurs de français : proposez cours et séances individuelles aux apprenants qui préparent le TEF et le TCF Canada. Candidature gratuite et examinée." },
    // Link-preview picture for this page only (instructor illustration + headline). Every other page keeps the default card.
    image: "/teach/og-teach.jpg",
  },
  guides: {
    en: { title: "Guides: NCLC 7, TEF Canada, TCF Canada and CRS points", description: "Plain-language guides to French for Canadian immigration: what NCLC 7 means, TEF Canada vs TCF Canada and the CRS points French can add." },
    fr: { title: "Guides : NCLC 7, TEF Canada, TCF Canada et points CRS", description: "Des guides clairs sur le français pour l’immigration au Canada : le NCLC 7, TEF Canada ou TCF Canada, et les points CRS du français." },
  },
  ai: {
    en: { title: "How We Use AI", description: "How Parlé 7 uses AI to score TEF and TCF Canada practice, what it can and can’t do, and how we check its accuracy." },
    fr: { title: "Notre utilisation de l’IA", description: "Comment Parlé 7 utilise l’IA pour noter la pratique du TEF et du TCF Canada, ce qu’elle peut et ne peut pas faire, et comment on vérifie sa précision." },
  },
  privacy: {
    en: { title: "Privacy Policy", description: "How Parlé 7 collects, uses and protects your information: what we keep, who we share it with, how long we keep it and your rights in Canada." },
    fr: { title: "Politique de confidentialité", description: "Comment Parlé 7 collecte, utilise et protège vos données : ce que nous gardons, avec qui nous les partageons, combien de temps, et vos droits." },
  },
  terms: {
    en: { title: "Terms of Use", description: "The terms for using Parlé 7, the TEF Canada and TCF Canada practice app: free features, paid plans, cancellation, refunds and fair use." },
    fr: { title: "Conditions d’utilisation", description: "Les conditions d’utilisation de Parlé 7, l’appli de pratique du TEF et du TCF Canada : gratuit, forfaits payants, annulation, remboursements." },
  },
};

export function pageMetadata(key: string, locale: Locale): Metadata {
  const c = PAGE_COPY[key];
  const copy = c[locale];
  // French variant: "/og/crs" → "/og/crs-fr", "/teach/og-teach.jpg" → "/teach/og-teach-fr.jpg"
  const image = c.image && locale === "fr" ? c.image.replace(/(\.[a-z]+)?$/, "-fr$1") : c.image;
  return buildMetadata({ locale, route: key, title: copy.title, description: copy.description, absoluteTitle: copy.absoluteTitle, image });
}
