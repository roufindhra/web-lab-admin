import { api, downloadApi } from "./api";

export type ModeEkspor = "komponen" | "agenda";

export type KategoriKampus =
  | "case_based"
  | "project_based"
  | "tugas"
  | "kuis"
  | "ets"
  | "eas";

export type BobotKampus = Record<KategoriKampus, number>;

export interface HurufMutu {
  min: number;
  huruf: string;
}

export type TipeAgendaEkspor = "pertemuan" | "ujian" | "tugas";

export interface AgendaEkspor {
  key: string;
  tipe: TipeAgendaEkspor;
  id: number;
  kode: string;
  label: string;
  bobot: number;
  kategori_saran: KategoriKampus | null;
  jumlah_item: number;
  plug: string | null;
}

export interface MappingAgenda {
  tipe: TipeAgendaEkspor;
  id: number;
  kategori: KategoriKampus;
  bobot: number;
  urutan: number;
}

export interface PengaturanEksporKampus {
  mode: ModeEkspor;
  bobot: BobotKampus;
  mapping: MappingAgenda[];
  agenda: AgendaEkspor[];
  huruf_mutu: HurufMutu[];
}

export interface SimpanPengaturanEksporInput {
  mode: ModeEkspor;
  bobot: BobotKampus;
  mapping: MappingAgenda[];
}

export type SimpanPengaturanEksporResult = Pick<
  PengaturanEksporKampus,
  "mode" | "bobot" | "mapping"
>;

const base = (slug: string) =>
  `/api/admin/praktikum/${encodeURIComponent(slug)}/ekspor-kampus`;

export const eksporKampusService = {
  async pengaturan(slug: string): Promise<PengaturanEksporKampus> {
    return api<PengaturanEksporKampus>(`${base(slug)}/pengaturan`);
  },

  async simpanPengaturan(
    slug: string,
    payload: SimpanPengaturanEksporInput,
  ): Promise<SimpanPengaturanEksporResult> {
    return api<SimpanPengaturanEksporResult>(`${base(slug)}/pengaturan`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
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
