import { redirect } from "next/navigation";

/** Any address inside the app that doesn't exist (an old link, a typo) goes to Home instead of a "page not found". */
export default function MissingAppPage() {
  redirect("/app");
}
