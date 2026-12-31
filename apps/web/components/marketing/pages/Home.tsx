import { NewYearNote } from "@/components/marketing/NewYearNote";
import { ReferralBanner } from "@/components/referral/ReferralBanner";
import { LearnerReviews } from "@/components/marketing/LearnerReviews";
import { Nav } from "@/components/marketing/Nav";
import { FrenchPoints, Hero, MobileCta, Steps } from "@/components/marketing/Hero";
import { Footer } from "@/components/marketing/Sections";
import { SignedInRedirect } from "@/components/marketing/SignedInRedirect";

export default function LandingPage() {
  return (
    <main className="overflow-x-clip">
      <SignedInRedirect />
      <ReferralBanner />
      <Nav tone="light" />
      <Hero />
      <LearnerReviews />
      <NewYearNote />
      <Steps />
      <FrenchPoints />
      <Footer />
      <MobileCta />
    </main>
  );
}
