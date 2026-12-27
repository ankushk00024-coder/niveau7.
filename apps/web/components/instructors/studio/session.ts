/** Where the teacher's key lives. A private link stays for this tab; signing in with a password stays on the device until they sign out. */
const KEY = "p7.teach.key";
export const keep = (key: string, device: boolean) => {
  try {
    sessionStorage.setItem(KEY, key);
    if (device) localStorage.setItem(KEY, key);
  } catch {}
};
export const kept = (): string | null => {
  try {
    return sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
export const leave = () => {
  try {
    sessionStorage.removeItem(KEY);
    localStorage.removeItem(KEY);
  } catch {}
};
