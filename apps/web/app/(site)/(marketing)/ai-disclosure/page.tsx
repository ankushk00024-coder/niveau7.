import AiDisclosure from "@/components/marketing/pages/AiDisclosure";
import { PublicPage } from "@/components/seo/PublicPage";
import { pageMetadata } from "@/lib/seo-pages";

const L = "en" as const;
export const metadata = pageMetadata("ai", L);

export default function Page() {
  return (
    <PublicPage route="ai" locale={L} schema={[]}>
      <AiDisclosure />
    </PublicPage>
  );
}
