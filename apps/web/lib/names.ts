/**
 * The first name to greet someone by. E-mail sign-ups start with their address's local part as display name
 * ("john.smith92", "qa01.parle7"); greeting "qa01.parle7" looks broken, so we only use a first word that reads like a name.
 */
export function firstName(displayName: string | null | undefined): string {
  const w = (displayName ?? "").trim().split(/[\s._-]+/)[0] ?? "";
  if (!/^\p{L}[\p{L}'’]{1,29}$/u.test(w)) return "";
  if (w.length <= 3 && w === w.toLowerCase()) return ""; // "qa", "abc": initials or handles, not names
  return w[0].toLocaleUpperCase() + w.slice(1);
}
