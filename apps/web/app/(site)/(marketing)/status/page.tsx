import Status from "@/components/marketing/pages/Status";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({
  locale: "en",
  path: "/status",
  title: "System Status",
  description: "Live status of Parlé 7: the app, sign-in, AI scoring, speech and payments, with any incident we are working on.",
  noindex: true,
});

export default function Page() {
  return <Status />;
}
