import Terms from "@/components/marketing/pages/Terms";
import { PublicPage } from "@/components/seo/PublicPage";
import { pageMetadata } from "@/lib/seo-pages";

const L = "fr" as const;
export const metadata = pageMetadata("terms", L);

export default function Page() {
  return (
    <PublicPage route="terms" locale={L} schema={[]}>
      <Terms />
    </PublicPage>
  );
}
