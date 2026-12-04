import { GuidePage, guideMetadata, guideParams } from "@/lib/content/guide-pages";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => guideParams("en");

export async function generateMetadata({ params }: Props) {
  return guideMetadata((await params).slug, "en");
}

export default async function Page({ params }: Props) {
  return <GuidePage slug={(await params).slug} locale="en" />;
}
