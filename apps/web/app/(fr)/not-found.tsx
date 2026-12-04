import { NotFoundView } from "@/components/marketing/NotFoundView";
import { LocaleScope } from "@/lib/i18n";

export default function NotFound() {
  return (
    <LocaleScope locale="fr" path="/fr">
      <NotFoundView />
    </LocaleScope>
  );
}
