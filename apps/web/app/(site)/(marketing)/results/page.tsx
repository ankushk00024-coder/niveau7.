import Results from "@/components/marketing/pages/Results";
import { PublicPage } from "@/components/seo/PublicPage";
import { pageMetadata } from "@/lib/seo-pages";

const L = "en" as const;
export const metadata = pageMetadata("results", L);

export default function Page() {
  return (
    <PublicPage route="results" locale={L} schema={[]} pageType="CollectionPage">
      <Results />
    </PublicPage>
  );
}
