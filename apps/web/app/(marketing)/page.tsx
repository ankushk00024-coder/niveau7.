import { Nav } from "@/components/marketing/Nav";
import { Hero } from "@/components/marketing/Hero";
import { Method } from "@/components/marketing/Method";
import { WeakestLink } from "@/components/marketing/WeakestLink";
import { ExaminerShowcase } from "@/components/marketing/ExaminerShowcase";
import { Exams, Faq, FinalCta, Footer, HowItWorks, Marquee, Principles } from "@/components/marketing/Sections";

export default function LandingPage() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <Hero />
      <Marquee />
      <WeakestLink />
      <Method />
      <ExaminerShowcase />
      <HowItWorks />
      <Principles />
      <Exams />
      <Faq />
      <FinalCta />
      <Footer />
    </main>
  );
}
