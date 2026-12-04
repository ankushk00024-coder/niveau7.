import { GuidePage, guideMetadata, guideParams } from "@/lib/content/guide-pages";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => guideParams("fr");

export async function generateMetadata({ params }: Props) {
  return guideMetadata((await params).slug, "fr");
}

export default async function Page({ params }: Props) {
  return <GuidePage slug={(await params).slug} locale="fr" />;
}
