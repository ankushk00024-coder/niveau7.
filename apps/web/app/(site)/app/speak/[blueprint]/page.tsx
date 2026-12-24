"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, use } from "react";
import { ArrowLeft } from "lucide-react";
import { SpeakingFlow } from "@/components/speaking/SpeakingFlow";

export default function SpeakTaskPage({ params }: { params: Promise<{ blueprint: string }> }) {
  const { blueprint } = use(params);
  return (
    <div>
      <Suspense>
        <BackLink />
      </Suspense>
      <Suspense>
        <WithMode blueprint={blueprint} />
      </Suspense>
    </div>
  );
}

function WithMode({ blueprint }: { blueprint: string }) {
  const sp = useSearchParams();
  const mode = sp.get("mode") === "confidence" ? "confidence" : "exam";
  const mockId = sp.get("mock");
  return <SpeakingFlow key={`${blueprint}-${mode}`} blueprintId={blueprint} context="practice" defaultMode={mockId ? "exam" : mode} missionId={sp.get("mission")} mockId={mockId} mockLevel={mockId && sp.get("level") ? Number(sp.get("level")) || null : null} ghostOf={sp.get("ghost")} fixedScenarioId={sp.get("scenario") ?? undefined} />;
}

function BackLink() {
  const sp = useSearchParams();
  const mock = sp.get("mock");
  const ghost = sp.get("ghost");
  return (
    <Link href={mock ? `/app/mock/${mock}` : ghost ? "/app/ghost" : "/app/speak/exam"} className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
      <ArrowLeft size={15} /> {mock ? "Practice exam" : ghost ? "Beat your score" : "AI examiner"}
    </Link>
  );
}
