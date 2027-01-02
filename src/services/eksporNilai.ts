import { downloadApi } from "./api";

const base = (slug: string) =>
  `/api/admin/praktikum/${encodeURIComponent(slug)}/ekspor-nilai`;

export const eksporNilaiService = {
  async unduh(slug: string): Promise<{ blob: Blob; filename: string | null }> {
    return downloadApi(base(slug));
  },
};
