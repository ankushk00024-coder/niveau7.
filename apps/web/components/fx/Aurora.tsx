import { cn } from "@/lib/cn";

/** Slow-moving colour field behind dark sections. Pure CSS, GPU-friendly. */
export function Aurora({ className }: { className?: string }) {
  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)} aria-hidden>
      <div className="absolute -top-[30%] left-[-10%] h-[70vmax] w-[70vmax] rounded-full bg-[radial-gradient(circle_at_center,rgba(200,16,46,0.55),transparent_60%)] blur-3xl animate-aurora" />
      <div
        className="absolute top-[10%] right-[-20%] h-[60vmax] w-[60vmax] rounded-full bg-[radial-gradient(circle_at_center,rgba(42,111,151,0.6),transparent_60%)] blur-3xl animate-aurora"
        style={{ animationDelay: "-6s", animationDuration: "22s" }}
      />
      <div
        className="absolute bottom-[-30%] left-[25%] h-[50vmax] w-[50vmax] rounded-full bg-[radial-gradient(circle_at_center,rgba(246,196,83,0.22),transparent_60%)] blur-3xl animate-aurora"
        style={{ animationDelay: "-12s", animationDuration: "26s" }}
      />
    </div>
  );
}
