import { api } from "./api";
import type {
  CakupanPenilaian,
  UjianKomponen,
  UjianLogika,
  UjianStatus,
  TipeUjian,
} from "@/utils/ujian";

export interface ApiUjian {
  id: number;
  praktikum_id: number;
  nama: string;
  tipe: TipeUjian;
  plug: string | null;
  tanggal: string | null;
  status: UjianStatus;
  komponen: UjianKomponen[];
  logika: UjianLogika;
  created_at: string;
  updated_at: string;
}

export interface UjianInput {
  nama: string;
  tipe: TipeUjian;
  plug: string | null;
  tanggal: string | null;
  status: UjianStatus;
  komponen: UjianKomponen[];
  logika: UjianLogika;
}

export interface SheetRow {
  key: string;
  label: string;
  sublabel: string;
  memberCount: number;
  nim: number | string | null;
  nama: string | null;
  kelompok: string | null;
  plug: string | null;
  nilai: Record<string, string | boolean>;
  revisi: number;
  tampilan: Record<string, string>;
  subtotal: number | null;
  status: "lulus" | "gagal" | "belum";
  lengkap: boolean;
}

export interface SheetSection {
  cakupan: CakupanPenilaian;
  judul: string;
  komponen: UjianKomponen[];
  baris: SheetRow[];
  filterOptions: Record<string, string[]>;
  totalBaris: number;
}

export interface SheetResponse {
  ujian: ApiUjian;
  sections: SheetSection[];
}

export interface RekapRow {
  id: number;
  nim: number;
  nama: string;
  kelompok: string | null;
  plug: string;
  nilai: number | null;
  status: "lulus" | "gagal" | "belum";
  lengkap: boolean;
}

export type FilterState = Record<string, Record<string, string[]>>;
export type SortState = Record<
  string,
  Array<{ key: string; direction: "asc" | "desc" }>
>;

export interface SheetParams {
  search: string;
  filters: FilterState;
  sorts: SortState;
}

export interface PerubahanNilai {
  cakupan: CakupanPenilaian;
  entitas: string;
  komponen: string;
  nilai: string | boolean | null;
  revisi?: number | null;
}

export interface ApiUjianTemplate {
  id: number;
  nama: string;
  scope: "global" | "praktikum";
  praktikum_id: number | null;
  komponen: UjianKomponen[];
  logika: UjianLogika;
  created_at: string;
  updated_at: string;
}

const base = (slug: string) =>
  `/api/admin/praktikum/${encodeURIComponent(slug)}/ujian`;

function queryString(params: SheetParams): string {
  const query = new URLSearchParams();

  if (params.search.trim() !== "") query.set("search", params.search);
  if (Object.keys(params.filters).length > 0) {
    query.set("filters", JSON.stringify(params.filters));
  }
  if (Object.keys(params.sorts).length > 0) {
    query.set("sorts", JSON.stringify(params.sorts));
  }

  const value = query.toString();
  return value === "" ? "" : `?${value}`;
}

export const ujianService = {
  async list(slug: string): Promise<ApiUjian[]> {
    const response = await api<{ data: ApiUjian[] }>(base(slug));
    return response.data;
  },

  async get(slug: string, id: number): Promise<ApiUjian> {
    return api<ApiUjian>(`${base(slug)}/${id}`);
  },

  async create(slug: string, payload: UjianInput): Promise<ApiUjian> {
    return api<ApiUjian>(base(slug), {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async update(
    slug: string,
    id: number,
    payload: UjianInput,
  ): Promise<ApiUjian> {
    return api<ApiUjian>(`${base(slug)}/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async destroy(slug: string, id: number): Promise<void> {
    await api<void>(`${base(slug)}/${id}`, { method: "DELETE" });
  },

  async sheet(
    slug: string,
    id: number,
    params: SheetParams,
  ): Promise<SheetResponse> {
    return api<SheetResponse>(
      `${base(slug)}/${id}/sheet${queryString(params)}`,
    );
  },

  async saveNilai(
    slug: string,
    id: number,
    perubahan: PerubahanNilai[],
    params: SheetParams,
  ): Promise<SheetResponse> {
    return api<SheetResponse>(`${base(slug)}/${id}/nilai`, {
      method: "PUT",
      silent: true,
      body: JSON.stringify({
        perubahan,
        search: params.search,
        filters: params.filters,
        sorts: params.sorts,
      }),
    });
  },

  async rekap(slug: string, id: number, search = ""): Promise<RekapRow[]> {
    const query = search.trim() === "" ? "" : `?search=${encodeURIComponent(search)}`;
    const response = await api<{ data: RekapRow[] }>(
      `${base(slug)}/${id}/rekap${query}`,
    );
    return response.data;
  },

  async listTemplates(slug: string): Promise<ApiUjianTemplate[]> {
    const response = await api<{ data: ApiUjianTemplate[] }>(
      `${base(slug)}-template`,
    );
    return response.data;
  },

  async createTemplate(
    slug: string,
    payload: {
      nama: string;
      scope: "global" | "praktikum";
      komponen: UjianKomponen[];
      logika: UjianLogika;
    },
  ): Promise<ApiUjianTemplate> {
    return api<ApiUjianTemplate>(`${base(slug)}-template`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async deleteTemplate(slug: string, id: number): Promise<void> {
    await api<void>(`${base(slug)}-template/${id}`, { method: "DELETE" });
  },
};
