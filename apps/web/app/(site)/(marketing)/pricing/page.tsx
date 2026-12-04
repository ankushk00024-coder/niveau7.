import Pricing from "@/components/marketing/pages/Pricing";
import { PublicPage } from "@/components/seo/PublicPage";
import { pageMetadata } from "@/lib/seo-pages";
import { softwareApp, faq } from "@/lib/schema";
import { PRICING_FAQ } from "@/lib/billing/faq";

const L = "en" as const;
export const metadata = pageMetadata("pricing", L);

export default function Page() {
  return (
    <PublicPage route="pricing" locale={L} schema={[softwareApp(L), faq(PRICING_FAQ.map((x) => ({ q: x.q[L], a: x.a[L] })))]}>
      <Pricing />
    </PublicPage>
  );
}
