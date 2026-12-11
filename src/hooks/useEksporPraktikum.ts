import { useState } from "react";
import {
  eksporKampusService,
  praktikumService,
  ujianService,
  type AssignMahasiswa,
  type NilaiMahasiswa,
  type Praktikum,
} from "@/services";
import { eksporNilaiPraktikumExcel } from "@/utils/exportNilaiExcel";
import type { Ujian, UjianNilai } from "@/utils/ujian";

export function useEksporPraktikum(praktikum: Praktikum) {
  const [isExportingNilai, setIsExportingNilai] = useState(false);
  const [isExportingKampus, setIsExportingKampus] = useState(false);

  const eksporNilai = async () => {
    setIsExportingNilai(true);

    try {
      const daftarUjian = await ujianService.list(praktikum.slug);
      const nilaiUjian: Record<string, UjianNilai> = {};

      await Promise.all(
        daftarUjian.map(async (item) => {
          const hasil = await ujianService.sheet(praktikum.slug, item.id, {
            search: "",
            filters: {},
            sorts: {},
          });

          const nilai: UjianNilai = {};
          for (const section of hasil.sections) {
            for (const row of section.baris) {
              nilai[`${section.cakupan}:${row.key}`] = row.nilai;
            }
          }
          nilaiUjian[String(item.id)] = nilai;
        }),
      );

      const ujian: Ujian[] = daftarUjian.map((item) => ({
        id: String(item.id),
        praktikumSlug: praktikum.slug,
        nama: item.nama,
        tipe: item.tipe,
        plug: item.plug,
        tanggal: item.tanggal,
        status: item.status,
        komponen: item.komponen,
        logika: item.logika,
        createdAt: item.created_at,
        updatedAt: item.updated_at,
      }));

      const pertemuan = await praktikumService.listPertemuan(praktikum.slug);
      const perPlug = await Promise.all(
        praktikum.plugs.map(async (jadwal) => {
          const [mahasiswa, nilai] = await Promise.all([
            praktikumService.listMahasiswa(praktikum.slug, jadwal.plug, true),
            praktikumService.listNilaiPlug(praktikum.slug, jadwal.plug),
          ]);

          return { plug: jadwal.plug, mahasiswa, nilai };
        }),
      );

      const mahasiswaPerPlug: Record<string, AssignMahasiswa[]> = {};
      const nilaiPertemuanPerPlug: Record<string, NilaiMahasiswa[]> = {};

      for (const item of perPlug) {
        mahasiswaPerPlug[item.plug] = item.mahasiswa;
        nilaiPertemuanPerPlug[item.plug] = item.nilai;
      }

      await eksporNilaiPraktikumExcel({
        praktikum: {
          slug: praktikum.slug,
          label: praktikum.label,
          semester: praktikum.semester,
          plugs: praktikum.plugs,
        },
        ujianList: ujian,
        nilaiUjian,
        mahasiswaPerPlug,
        pertemuan,
        nilaiPertemuanPerPlug,
      });
    } catch {
      window.alert("Gagal mengekspor nilai ke Excel. Silakan coba lagi.");
    } finally {
      setIsExportingNilai(false);
    }
  };

  const eksporKampus = async () => {
    setIsExportingKampus(true);

    try {
      const hasil = await eksporKampusService.unduh(praktikum.slug);
      const url = URL.createObjectURL(hasil.blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = hasil.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      // Error sudah ditampilkan otomatis di modal global.
    } finally {
      setIsExportingKampus(false);
    }
  };

  return {
    eksporNilai,
    isExportingNilai,
    eksporKampus,
    isExportingKampus,
  };
}
