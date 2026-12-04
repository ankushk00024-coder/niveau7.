import CrsCalculator from "@/components/marketing/pages/CrsCalculator";
import { PublicPage } from "@/components/seo/PublicPage";
import { pageMetadata } from "@/lib/seo-pages";
import { crsCalculator, faq } from "@/lib/schema";
import { CRS_FAQ } from "@/lib/content/crs-faq";

const L = "fr" as const;
export const metadata = pageMetadata("crs", L);

export default function Page() {
  return (
    <PublicPage route="crs" locale={L} schema={[crsCalculator(L), faq(CRS_FAQ.map((x) => ({ q: x.q[L], a: x.a[L] })))]}>
      <CrsCalculator />
    </PublicPage>
  );
}
