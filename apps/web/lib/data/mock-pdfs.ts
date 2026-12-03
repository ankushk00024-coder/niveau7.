/** Preview PDF packs: metadata in localStorage, files kept in memory for this tab only (the real files live in Supabase Storage). */
import type { PdfPack } from "@/lib/types";
import type { DataSource } from "./source";
import { read, uuid, wait, write } from "./store";

const KEY = "n7.mock.pdfPacks";
const files = new Map<string, string>();
const packs = () => read<PdfPack[]>(KEY) ?? [];

export const pdfMock: Pick<DataSource, "listPdfPacks" | "openPdfPack" | "uploadPdfPack" | "savePdfPack" | "deletePdfPack"> = {
  async listPdfPacks() {
    await wait(60);
    return [...packs()].sort((a, b) => a.sort - b.sort || b.created_at.localeCompare(a.created_at));
  },
  async openPdfPack(id) {
    const p = packs().find((x) => x.id === id);
    if (!p) throw new Error("NOT_FOUND");
    const url = files.get(p.file_path);
    if (!url) throw new Error("PREVIEW_FILE_MISSING");
    write(KEY, packs().map((x) => (x.id === id ? { ...x, downloads: x.downloads + 1 } : x)));
    return url;
  },
  async uploadPdfPack(file) {
    if (file.type !== "application/pdf") throw new Error("NOT_PDF");
    const path = `packs/${uuid()}.pdf`;
    files.set(path, URL.createObjectURL(file));
    return { path, size: file.size };
  },
  async savePdfPack(p) {
    await wait(120);
    const all = packs();
    if (p.id) {
      write(KEY, all.map((x) => (x.id === p.id ? { ...x, ...p } : x)));
      return p.id;
    }
    const id = uuid();
    const row: PdfPack = {
      id, title_en: p.title_en ?? "", title_fr: p.title_fr ?? "", summary_en: p.summary_en ?? "", summary_fr: p.summary_fr ?? "",
      exam: p.exam ?? "both", skill: p.skill ?? "mixed", level: p.level ?? "B1", pages: p.pages ?? null, questions: p.questions ?? null,
      file_path: p.file_path ?? "", size_bytes: p.size_bytes ?? null, published: !!p.published, sort: p.sort ?? 100, downloads: 0, created_at: new Date().toISOString(),
    };
    write(KEY, [...all, row]);
    return id;
  },
  async deletePdfPack(id) {
    write(KEY, packs().filter((x) => x.id !== id));
  },
};
