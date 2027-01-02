import { useState } from "react";
import { eksporKampusService, eksporNilaiService, type Praktikum } from "@/services";

function unduhBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function useEksporPraktikum(praktikum: Praktikum) {
  const [isExportingNilai, setIsExportingNilai] = useState(false);
  const [isExportingKampus, setIsExportingKampus] = useState(false);

  const eksporNilai = async () => {
    setIsExportingNilai(true);

    try {
      const hasil = await eksporNilaiService.unduh(praktikum.slug);
      unduhBlob(
        hasil.blob,
        hasil.filename ?? `Nilai_${praktikum.slug}.xlsx`,
      );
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
      unduhBlob(hasil.blob, hasil.filename ?? "Nilai Praktikum.xlsx");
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
