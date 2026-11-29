import { Nav } from "@/components/marketing/Nav";
import { Hero, Steps } from "@/components/marketing/Hero";
import { Footer } from "@/components/marketing/Sections";

export default function LandingPage() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <Hero />
      <Steps />
      <Footer />
    </main>
  );
}
