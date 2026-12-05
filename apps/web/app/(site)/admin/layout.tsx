import { AdminShell } from "@/components/admin/AdminShell";
import { EnglishOnly } from "@/lib/i18n";

/** The admin panel is always in English, whatever language the person uses in the learner app. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <EnglishOnly>
      <AdminShell>{children}</AdminShell>
    </EnglishOnly>
  );
}
