import Home from "@/components/marketing/pages/Home";
import { PublicPage } from "@/components/seo/PublicPage";
import { pageMetadata } from "@/lib/seo-pages";
import { softwareApp } from "@/lib/schema";

const L = "fr" as const;
export const metadata = pageMetadata("home", L);

export default function Page() {
  return (
    <PublicPage route="home" locale={L} schema={[softwareApp(L)]}>
      <Home />
    </PublicPage>
  );
}
