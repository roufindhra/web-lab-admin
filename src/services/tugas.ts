import { api } from "./api";
import type {
  CakupanTugas,
  JenisTugas,
  ModePenilaianTugas,
  StatusPersetujuan,
  StatusTugas,
  TugasParameter,
} from "@/utils/tugas";

export interface ApiTugas {
  id: number;
  praktikum_id: number;
  pertemuan_id: number | null;
  pertemuan?: { id: number; nomor: number } | null;
  nama: string;
  deskripsi: string | null;
  jenis: JenisTugas;
  cakupan: CakupanTugas;
  plug: string | null;
  tanggal: string | null;
  status: StatusTugas;
  mode_penilaian: ModePenilaianTugas;
  pakai_bobot_kontribusi: boolean;
  parameter: TugasParameter[];
  created_at: string;
  updated_at: string;
}

export interface TugasInput {
  nama: string;
  deskripsi: string | null;
  jenis: JenisTugas;
  cakupan: CakupanTugas;
  pertemuan_id: number | null;
  plug: string | null;
  tanggal: string | null;
  status: StatusTugas;
  mode_penilaian: ModePenilaianTugas;
  pakai_bobot_kontribusi: boolean;
  parameter: TugasParameter[];
}

export interface NilaiTugasRow {
  mahasiswa_id: number;
  nim: number;
  nama: string;
  kelompok: string | null;
  plug: string | null;
  nilai: Record<string, number | null>;
  total: number | null;
  total_kelompok: number | null;
  bobot_kontribusi: number;
  status: StatusPersetujuan | null;
  catatan: string | null;
  revisi: number;
}

export interface PerubahanNilaiTugas {
  mahasiswa_id: number;
  nilai?: Record<string, number | null>;
  status?: StatusPersetujuan | null;
  catatan?: string | null;
  revisi?: number | null;
}

const base = (slug: string) =>
  `/api/admin/praktikum/${encodeURIComponent(slug)}/tugas`;

export const tugasService = {
  async list(slug: string): Promise<ApiTugas[]> {
    const response = await api<{ data: ApiTugas[] }>(base(slug));
    return response.data ?? [];
  },

  async create(slug: string, payload: TugasInput): Promise<ApiTugas> {
    return api<ApiTugas>(base(slug), {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async update(slug: string, id: number, payload: TugasInput): Promise<ApiTugas> {
    return api<ApiTugas>(`${base(slug)}/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async destroy(slug: string, id: number): Promise<void> {
    await api<{ message: string }>(`${base(slug)}/${id}`, {
      method: "DELETE",
    });
  },

  async nilai(
    slug: string,
    id: number,
    plug?: string | null,
  ): Promise<NilaiTugasRow[]> {
    const query = plug ? `?plug=${encodeURIComponent(plug)}` : "";
    const response = await api<{ data: NilaiTugasRow[] }>(
      `${base(slug)}/${id}/nilai${query}`,
    );
    return response.data ?? [];
  },

  async simpanNilai(
    slug: string,
    id: number,
    items: PerubahanNilaiTugas[],
    plug?: string | null,
  ): Promise<NilaiTugasRow[]> {
    const query = plug ? `?plug=${encodeURIComponent(plug)}` : "";
    const response = await api<{ data: NilaiTugasRow[] }>(
      `${base(slug)}/${id}/nilai${query}`,
      {
        method: "PUT",
        silent: true,
        body: JSON.stringify({ items }),
      },
    );
    return response.data ?? [];
  },

  async simpanKontribusi(
    slug: string,
    id: number,
    items: Array<{ mahasiswa_id: number; bobot: number }>,
    plug?: string | null,
  ): Promise<NilaiTugasRow[]> {
    const query = plug ? `?plug=${encodeURIComponent(plug)}` : "";
    const response = await api<{ data: NilaiTugasRow[] }>(
      `${base(slug)}/${id}/kontribusi${query}`,
      {
        method: "PUT",
        silent: true,
        body: JSON.stringify({ items }),
      },
    );
    return response.data ?? [];
  },
};
