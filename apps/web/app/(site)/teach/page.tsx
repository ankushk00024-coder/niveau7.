import Teach from "@/components/marketing/pages/Teach";
import { PublicPage } from "@/components/seo/PublicPage";
import { pageMetadata } from "@/lib/seo-pages";

const L = "en" as const;
export const metadata = pageMetadata("teach", L);

export default function Page() {
  return (
    <PublicPage route="teach" locale={L}>
      <Teach />
    </PublicPage>
  );
}
