import { Nav } from "@/components/marketing/Nav";
import { FrenchPoints, Hero, MobileCta, Steps } from "@/components/marketing/Hero";
import { Footer } from "@/components/marketing/Sections";
import { SignedInRedirect } from "@/components/marketing/SignedInRedirect";

export default function LandingPage() {
  return (
    <main className="overflow-x-clip">
      <SignedInRedirect />
      <Nav tone="light" />
      <Hero />
      <Steps />
      <FrenchPoints />
      <Footer />
      <MobileCta />
    </main>
  );
}
