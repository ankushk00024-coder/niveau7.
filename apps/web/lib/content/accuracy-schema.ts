import { article } from "@/lib/schema";
import type { Locale } from "@/lib/routes";

/** /accuracy as a Report (a kind of Article): published with the calibrator (25 Nov 2026), about TEF Canada and TCF Canada. */
export function accuracyReport(locale: Locale) {
  return {
    ...article({
      route: "accuracy",
      locale,
      headline: locale === "fr" ? "Rapport de précision de la notation IA : TEF et TCF Canada" : "AI Scoring Accuracy Report: TEF & TCF Canada",
      description:
        locale === "fr"
          ? "Nos notes IA comparées aux examinateurs certifiés et aux vrais résultats du TEF et du TCF Canada, avec leurs limites connues."
          : "How Parlé 7 AI scores compare with certified examiners and real TEF/TCF Canada results, with the limits we know about.",
      published: "2026-11-25",
    }),
    "@type": "Report",
  };
}
