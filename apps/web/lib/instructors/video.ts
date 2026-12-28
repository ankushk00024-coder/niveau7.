/** A teacher's introduction video: the player address, rebuilt from the video's id only, so nothing else in a pasted link reaches the page. */
export type IntroVideo = { site: "YouTube" | "Vimeo"; src: string; link: string; tall: boolean };

export function introVideo(raw: string | null | undefined): IntroVideo | null {
  let u: URL;
  try {
    u = new URL((raw ?? "").trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
  const path = u.pathname.split("/").filter(Boolean);
  if (host === "youtube.com" || host === "youtu.be" || host === "youtube-nocookie.com") {
    const listed = ["shorts", "embed", "live"].includes(path[0]);
    const id = host === "youtu.be" ? path[0] : path[0] === "watch" ? u.searchParams.get("v") : listed ? path[1] : null;
    if (!id || !/^[\w-]{3,20}$/.test(id)) return null;
    // youtube-nocookie: no YouTube cookies until the learner presses play
    return { site: "YouTube", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1`, link: `https://www.youtube.com/watch?v=${id}`, tall: path[0] === "shorts" };
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const at = path.findIndex((x) => /^\d{5,12}$/.test(x));
    if (at < 0) return null;
    // an unlisted video needs its key: vimeo.com/<id>/<key> or ?h=<key>
    const key = [path[at + 1], u.searchParams.get("h")].find((x) => x && /^[0-9a-f]{6,40}$/i.test(x));
    return { site: "Vimeo", src: `https://player.vimeo.com/video/${path[at]}?${key ? `h=${key}&` : ""}dnt=1&playsinline=1`, link: `https://vimeo.com/${path[at]}${key ? `/${key}` : ""}`, tall: false };
  }
  return null;
}
