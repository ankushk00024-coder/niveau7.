import Accuracy from "@/components/marketing/pages/Accuracy";
import { PublicPage } from "@/components/seo/PublicPage";
import { pageMetadata } from "@/lib/seo-pages";
import { accuracyReport } from "@/lib/content/accuracy-schema";

const L = "fr" as const;
export const metadata = pageMetadata("accuracy", L);

export default function Page() {
  return (
    <PublicPage route="accuracy" locale={L} schema={[accuracyReport(L)]}>
      <Accuracy />
    </PublicPage>
  );
}
