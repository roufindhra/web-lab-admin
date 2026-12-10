import { api, downloadApi } from "./api";

export interface BobotKampus {
  case_based: number;
  project_based: number;
  tugas: number;
  kuis: number;
  ets: number;
  eas: number;
}

export interface HurufMutu {
  min: number;
  huruf: string;
}

export interface PengaturanEksporKampus {
  bobot: BobotKampus;
  huruf_mutu: HurufMutu[];
}

const base = (slug: string) =>
  `/api/admin/praktikum/${encodeURIComponent(slug)}/ekspor-kampus`;

export const eksporKampusService = {
  async pengaturan(slug: string): Promise<PengaturanEksporKampus> {
    return api<PengaturanEksporKampus>(`${base(slug)}/pengaturan`);
  },

  async simpanPengaturan(
    slug: string,
    bobot: BobotKampus,
  ): Promise<BobotKampus> {
    const response = await api<{ bobot: BobotKampus }>(
      `${base(slug)}/pengaturan`,
      {
        method: "PUT",
        body: JSON.stringify({ bobot }),
      },
    );

    return response.bobot;
  },

  async unduh(slug: string): Promise<{ blob: Blob; filename: string }> {
    const hasil = await downloadApi(`${base(slug)}/download`);

    return {
      blob: hasil.blob,
      filename: hasil.filename ?? "Nilai Praktikum.xlsx",
    };
  },

  async hurufMutu(): Promise<HurufMutu[]> {
    const response = await api<{ huruf_mutu: HurufMutu[] }>(
      "/api/admin/pengaturan/penilaian",
    );

    return response.huruf_mutu;
  },

  async simpanHurufMutu(hurufMutu: HurufMutu[]): Promise<HurufMutu[]> {
    const response = await api<{ huruf_mutu: HurufMutu[] }>(
      "/api/admin/pengaturan/penilaian",
      {
        method: "PUT",
        body: JSON.stringify({ huruf_mutu: hurufMutu }),
      },
    );

    return response.huruf_mutu;
  },
};
