import { redirect } from "next/navigation";

/** Any admin address that doesn't exist goes to the admin overview instead of a "page not found". */
export default function MissingAdminPage() {
  redirect("/admin");
}
