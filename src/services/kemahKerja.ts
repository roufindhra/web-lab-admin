import { api } from "./api";

export type KemahKerjaStatus = "draft" | "aktif" | "selesai";

export type SesiPenilaian = "pengukuran" | "laporan";

export interface KemahKerja {
  id: number;
  nama: string;
  slug: string;
  angkatan: number;
  desa: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  status: KemahKerjaStatus;
  deskripsi: string;
}

export type KemahKerjaPayload = Omit<KemahKerja, "id" | "slug">;

export interface KemahKerjaKelompok {
  id: number;
  kegiatan_id: number;
  nama: string;
  area: string;
  ketua_id: number | null;
}

export type KemahKerjaKelompokPayload = Pick<
  KemahKerjaKelompok,
  "nama" | "area" | "ketua_id"
>;

export interface KemahKerjaPeserta {
  id: number;
  kegiatan_id: number;
  mahasiswa_id: number;
  nama: string;
  nim: number;
  kelompok_id: number | null;
}

export interface KemahKerjaPesertaInput {
  mahasiswa_id: number;
  nama: string;
  nim: number;
}

export interface KemahKerjaAturanPelanggaran {
  id: number;
  kegiatan_id: number;
  kode: string;
  sesi: SesiPenilaian;
  nama: string;
  bobot: number;
  deskripsi: string;
}

export type KemahKerjaAturanPayload = Pick<
  KemahKerjaAturanPelanggaran,
  "kode" | "sesi" | "nama" | "bobot" | "deskripsi"
>;

export type AlokasiPelanggaran = "rata" | "anggota" | "kelompok";

export interface KemahKerjaKejadianPelanggaran {
  id: number;
  kegiatan_id: number;
  hari_ke: number;
  sesi: SesiPenilaian;
  aturan_id: number;
  kelompok_id: number | null;
  alokasi: AlokasiPelanggaran;
  bobot_anggota: Record<string, number>;
  keparahan: string | null;
  catatan: string;
}

export type KemahKerjaKejadianPayload = Omit<
  KemahKerjaKejadianPelanggaran,
  "id" | "kegiatan_id"
>;

export interface KemahKerjaAlokasiHarian {
  kegiatan_id: number;
  hari_ke: number;
  kelompok_id: number;
  alokasi: "rata" | "anggota";
  bobot_anggota: Record<string, number>;
}

export type KemahKerjaAlokasiPayload = Pick<
  KemahKerjaAlokasiHarian,
  "hari_ke" | "kelompok_id" | "alokasi" | "bobot_anggota"
>;

interface ListResponse<T> {
  data: T[];
}

const base = "/api/admin/kemah-kerja";
const pathKegiatan = (slug: string) => `${base}/${encodeURIComponent(slug)}`;

function normalizeBobot<
  T extends {
    bobot_anggota?: Record<string, number> | null;
    keparahan?: string | null;
  },
>(
  item: T,
): T & { bobot_anggota: Record<string, number>; keparahan: string | null } {
  return {
    ...item,
    bobot_anggota: item.bobot_anggota ?? {},
    keparahan: item.keparahan ?? null,
  };
}

function normalizeAturan(
  item: KemahKerjaAturanPelanggaran,
): KemahKerjaAturanPelanggaran {
  return {
    ...item,
    bobot: Number(item.bobot),
    deskripsi: item.deskripsi ?? "",
  };
}

export const kemahKerjaService = {
  async listKegiatan(): Promise<KemahKerja[]> {
    const response = await api<ListResponse<KemahKerja>>(base);
    return response.data;
  },

  async getKegiatan(slug: string): Promise<KemahKerja> {
    return api<KemahKerja>(pathKegiatan(slug));
  },

  async createKegiatan(payload: KemahKerjaPayload): Promise<KemahKerja> {
    return api<KemahKerja>(base, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateKegiatan(id: number, payload: KemahKerjaPayload): Promise<KemahKerja> {
    return api<KemahKerja>(`${base}/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async deleteKegiatan(id: number): Promise<void> {
    await api<{ message: string }>(`${base}/${id}`, { method: "DELETE" });
  },

  async listKelompok(slug: string): Promise<KemahKerjaKelompok[]> {
    const response = await api<ListResponse<KemahKerjaKelompok>>(
      `${pathKegiatan(slug)}/kelompok`,
    );
    return response.data.map((item) => ({ ...item, area: item.area ?? "" }));
  },

  async createKelompok(
    slug: string,
    payload: KemahKerjaKelompokPayload,
  ): Promise<KemahKerjaKelompok> {
    const response = await api<KemahKerjaKelompok>(
      `${pathKegiatan(slug)}/kelompok`,
      { method: "POST", body: JSON.stringify(payload) },
    );
    return { ...response, area: response.area ?? "" };
  },

  async generateKelompok(
    slug: string,
    jumlah: number,
  ): Promise<KemahKerjaKelompok[]> {
    const response = await api<ListResponse<KemahKerjaKelompok>>(
      `${pathKegiatan(slug)}/kelompok/generate`,
      { method: "POST", body: JSON.stringify({ jumlah }) },
    );
    return response.data.map((item) => ({ ...item, area: item.area ?? "" }));
  },

  async updateKelompok(
    slug: string,
    id: number,
    payload: KemahKerjaKelompokPayload,
  ): Promise<KemahKerjaKelompok> {
    const response = await api<KemahKerjaKelompok>(
      `${pathKegiatan(slug)}/kelompok/${id}`,
      { method: "PUT", body: JSON.stringify(payload) },
    );
    return { ...response, area: response.area ?? "" };
  },

  async deleteKelompok(slug: string, id: number): Promise<void> {
    await api<{ message: string }>(
      `${pathKegiatan(slug)}/kelompok/${id}`,
      { method: "DELETE" },
    );
  },

  async listPeserta(slug: string): Promise<KemahKerjaPeserta[]> {
    const response = await api<ListResponse<KemahKerjaPeserta>>(
      `${pathKegiatan(slug)}/peserta`,
    );
    return response.data;
  },

  async addPeserta(
    slug: string,
    inputs: KemahKerjaPesertaInput[],
  ): Promise<KemahKerjaPeserta[]> {
    const response = await api<ListResponse<KemahKerjaPeserta>>(
      `${pathKegiatan(slug)}/peserta`,
      {
        method: "POST",
        body: JSON.stringify({
          mahasiswa_ids: inputs.map((item) => item.mahasiswa_id),
        }),
      },
    );
    return response.data;
  },

  async updatePesertaKelompok(
    slug: string,
    pesertaId: number,
    kelompokId: number | null,
  ): Promise<KemahKerjaPeserta> {
    return api<KemahKerjaPeserta>(
      `${pathKegiatan(slug)}/peserta/${pesertaId}`,
      { method: "PUT", body: JSON.stringify({ kelompok_id: kelompokId }) },
    );
  },

  async syncPesertaKelompok(
    slug: string,
    assignments: Record<number, number | null>,
  ): Promise<void> {
    await api<{ message: string }>(
      `${pathKegiatan(slug)}/peserta/kelompok`,
      { method: "PUT", body: JSON.stringify({ assignments }) },
    );
  },

  async removePeserta(slug: string, pesertaId: number): Promise<void> {
    await api<{ message: string }>(
      `${pathKegiatan(slug)}/peserta/${pesertaId}`,
      { method: "DELETE" },
    );
  },

  async listAturan(slug: string): Promise<KemahKerjaAturanPelanggaran[]> {
    const response = await api<ListResponse<KemahKerjaAturanPelanggaran>>(
      `${pathKegiatan(slug)}/aturan`,
    );
    return response.data.map(normalizeAturan);
  },

  async createAturan(
    slug: string,
    payload: KemahKerjaAturanPayload,
  ): Promise<KemahKerjaAturanPelanggaran> {
    const response = await api<KemahKerjaAturanPelanggaran>(
      `${pathKegiatan(slug)}/aturan`,
      { method: "POST", body: JSON.stringify(payload) },
    );
    return normalizeAturan(response);
  },

  async updateAturan(
    slug: string,
    id: number,
    payload: KemahKerjaAturanPayload,
  ): Promise<KemahKerjaAturanPelanggaran> {
    const response = await api<KemahKerjaAturanPelanggaran>(
      `${pathKegiatan(slug)}/aturan/${id}`,
      { method: "PUT", body: JSON.stringify(payload) },
    );
    return normalizeAturan(response);
  },

  async deleteAturan(slug: string, id: number): Promise<void> {
    await api<{ message: string }>(
      `${pathKegiatan(slug)}/aturan/${id}`,
      { method: "DELETE" },
    );
  },

  async listKejadian(slug: string): Promise<KemahKerjaKejadianPelanggaran[]> {
    const response = await api<ListResponse<KemahKerjaKejadianPelanggaran>>(
      `${pathKegiatan(slug)}/kejadian`,
    );
    return response.data.map(normalizeBobot);
  },

  async createKejadian(
    slug: string,
    payload: KemahKerjaKejadianPayload,
  ): Promise<KemahKerjaKejadianPelanggaran> {
    const response = await api<KemahKerjaKejadianPelanggaran>(
      `${pathKegiatan(slug)}/kejadian`,
      { method: "POST", body: JSON.stringify(payload) },
    );
    return normalizeBobot(response);
  },

  async updateKejadian(
    slug: string,
    id: number,
    payload: KemahKerjaKejadianPayload,
  ): Promise<KemahKerjaKejadianPelanggaran> {
    const response = await api<KemahKerjaKejadianPelanggaran>(
      `${pathKegiatan(slug)}/kejadian/${id}`,
      { method: "PUT", body: JSON.stringify(payload) },
    );
    return normalizeBobot(response);
  },

  async deleteKejadian(slug: string, id: number): Promise<void> {
    await api<{ message: string }>(
      `${pathKegiatan(slug)}/kejadian/${id}`,
      { method: "DELETE" },
    );
  },

  async listAlokasi(slug: string): Promise<KemahKerjaAlokasiHarian[]> {
    const response = await api<ListResponse<KemahKerjaAlokasiHarian>>(
      `${pathKegiatan(slug)}/alokasi`,
    );
    return response.data.map(normalizeBobot);
  },

  async saveAlokasi(
    slug: string,
    payload: KemahKerjaAlokasiPayload,
  ): Promise<KemahKerjaAlokasiHarian> {
    const response = await api<KemahKerjaAlokasiHarian>(
      `${pathKegiatan(slug)}/alokasi`,
      { method: "PUT", body: JSON.stringify(payload) },
    );
    return normalizeBobot(response);
  },
};
