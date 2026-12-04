import Privacy from "@/components/marketing/pages/Privacy";
import { PublicPage } from "@/components/seo/PublicPage";
import { pageMetadata } from "@/lib/seo-pages";

const L = "en" as const;
export const metadata = pageMetadata("privacy", L);

export default function Page() {
  return (
    <PublicPage route="privacy" locale={L} schema={[]}>
      <Privacy />
    </PublicPage>
  );
}
