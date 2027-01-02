import type { KategoriResmi } from "@/utils/ujian";

export type JenisTugas = "laporan_praktikum" | "tugas" | "proyek" | "lainnya";
export type CakupanTugas = "individu" | "kelompok";
export type StatusTugas = "draft" | "aktif" | "selesai";
export type ModePenilaianTugas = "nilai" | "persetujuan";
export type StatusPersetujuan = "approved" | "rejected";

export interface TugasParameter {
  nama: string;
  bobot: number;
  kategoriResmi: KategoriResmi | null;
}

export const LABEL_JENIS_TUGAS: Record<JenisTugas, string> = {
  laporan_praktikum: "Laporan Praktikum",
  tugas: "Tugas",
  proyek: "Proyek",
  lainnya: "Lainnya",
};

export const LABEL_CAKUPAN_TUGAS: Record<CakupanTugas, string> = {
  individu: "Individu",
  kelompok: "Kelompok",
};

export const LABEL_STATUS_TUGAS: Record<StatusTugas, string> = {
  draft: "Draft",
  aktif: "Aktif",
  selesai: "Selesai",
};

export const LABEL_MODE_PENILAIAN: Record<ModePenilaianTugas, string> = {
  nilai: "Nilai Angka",
  persetujuan: "Persetujuan",
};

export const LABEL_STATUS_PERSETUJUAN: Record<StatusPersetujuan, string> = {
  approved: "Disetujui",
  rejected: "Ditolak",
};

export function totalBobotTugas(parameter: TugasParameter[]): number {
  return parameter.reduce((total, item) => total + (Number(item.bobot) || 0), 0);
}
