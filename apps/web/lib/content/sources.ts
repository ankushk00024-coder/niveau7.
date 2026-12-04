/** Primary sources we cite on public pages (answer engines favour pages that cite official sources). */
export const SOURCES = {
  crs: { label: { en: "IRCC: Comprehensive Ranking System criteria", fr: "IRCC : critères du Système de classement global" }, url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/crs-criteria.html" },
  tests: { label: { en: "IRCC: language test requirements", fr: "IRCC : exigences des tests de langue" }, url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/language-requirements/language-testing.html" },
  categories: { label: { en: "IRCC: category-based selection", fr: "IRCC : sélection par catégorie" }, url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/submit-profile/rounds-invitations/category-based-selection.html" },
  tef: { label: { en: "CCI Paris Île-de-France (TEF Canada)", fr: "CCI Paris Île-de-France (TEF Canada)" }, url: "https://www.lefrancaisdesaffaires.fr/" },
  tcf: { label: { en: "France Éducation international (TCF Canada)", fr: "France Éducation international (TCF Canada)" }, url: "https://www.france-education-international.fr/" },
} as const;
