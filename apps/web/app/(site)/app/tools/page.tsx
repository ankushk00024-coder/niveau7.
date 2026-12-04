import { redirect } from "next/navigation";

/** /app/tools has no index of its own: the score tools start at the CRS panel. */
export default function ToolsIndex() {
  redirect("/app/tools/crs");
}
