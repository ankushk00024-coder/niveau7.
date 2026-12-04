import Consultants from "@/components/marketing/pages/Consultants";
import { PublicPage } from "@/components/seo/PublicPage";
import { pageMetadata } from "@/lib/seo-pages";
import { faq } from "@/lib/schema";
import { CONSULTANT_FAQ } from "@/lib/content/consultants";

const L = "en" as const;
export const metadata = pageMetadata("consultants", L);

export default function Page() {
  return (
    <PublicPage route="consultants" locale={L} schema={[faq(CONSULTANT_FAQ.map((x) => ({ q: x.q[L], a: x.a[L] })))]}>
      <Consultants />
    </PublicPage>
  );
}
