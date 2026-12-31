/**
 * Reviews shown on the landing and sign-in pages. Real ones only, from `app_reviews`, first names only, words exactly as written (the French
 * is a translation and says so). The average counts EVERY learner's rating, low ones too; the team's own accounts are left out.
 * To remove someone who asks: delete their line here.
 */
export const RATING = { average: 4.4, count: 15 } as const;

export type PublicReview = { name: string; stars: 5; words?: { en: string; fr: string } };
export const REVIEWS: PublicReview[] = [
  { name: "Navisha", stars: 5, words: { en: "Great place to practice anytime!", fr: "Un excellent endroit pour pratiquer à tout moment !" } },
  { name: "Eesha", stars: 5 },
  { name: "Karanbir", stars: 5 },
  { name: "Noor", stars: 5 },
];
