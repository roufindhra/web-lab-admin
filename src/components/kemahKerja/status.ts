import type { KemahKerjaStatus, SesiPenilaian } from "@/services";
import type { BadgeTone } from "@/components/ui/Badge";

export const STATUS_LABELS: Record<KemahKerjaStatus, string> = {
  draft: "Draft",
  aktif: "Aktif",
  selesai: "Selesai",
};

export const STATUS_TONES: Record<KemahKerjaStatus, BadgeTone> = {
  draft: "neutral",
  aktif: "info",
  selesai: "success",
};

export const SESI_LABELS: Record<SesiPenilaian, string> = {
  pengukuran: "Pengukuran",
  laporan: "Laporan Progress Harian",
};

export const SESI_TONES: Record<SesiPenilaian, BadgeTone> = {
  pengukuran: "info",
  laporan: "warning",
};

/** Label tampilan tingkat keparahan: nama angka menjadi "Tingkat N". */
export function labelKeparahan(nama: string): string {
  return /^\d+$/.test(nama.trim()) ? `Tingkat ${nama.trim()}` : nama;
}
