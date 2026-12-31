import type {
  KemahKerja,
  KemahKerjaAlokasiHarian,
  KemahKerjaAturanPelanggaran,
  KemahKerjaKejadianPelanggaran,
  KemahKerjaKelompok,
  KemahKerjaPeserta,
} from "@/services";

/** Selisih hari antara tanggal mulai dan selesai (selesai - mulai). */
export function hitungDurasiHari(tanggalMulai: string, tanggalSelesai: string): number | null {
  if (!tanggalMulai || !tanggalSelesai) return null;
  const mulai = new Date(`${tanggalMulai}T00:00:00`);
  const selesai = new Date(`${tanggalSelesai}T00:00:00`);
  if (Number.isNaN(mulai.getTime()) || Number.isNaN(selesai.getTime())) return null;
  return Math.round((selesai.getTime() - mulai.getTime()) / (24 * 60 * 60 * 1000));
}

function formatTanggalLokal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function tambahHari(tanggal: string, jumlahHari: number): string {
  if (!tanggal) return "";
  const date = new Date(`${tanggal}T00:00:00`);
  if (Number.isNaN(date.getTime())) return tanggal;
  date.setDate(date.getDate() + jumlahHari);
  return formatTanggalLokal(date);
}

export interface SesiHarian {
  hari_ke: number;
  tanggal: string;
}

/**
 * Daftar hari pelaksanaan. Jumlah hari mengikuti selisih tanggal mulai–selesai
 * (mulai 4 → selesai 14 = 10 hari), minimal 1 hari.
 */
export function daftarHariKegiatan(
  kegiatan: Pick<KemahKerja, "tanggal_mulai" | "tanggal_selesai">,
): SesiHarian[] {
  const durasi = hitungDurasiHari(kegiatan.tanggal_mulai, kegiatan.tanggal_selesai);
  const jumlahHari = Math.max(1, durasi ?? 0);

  return Array.from({ length: jumlahHari }, (_, index) => ({
    hari_ke: index + 1,
    tanggal: tambahHari(kegiatan.tanggal_mulai, index),
  }));
}

/**
 * Bobot efektif kejadian. Tingkat keparahan 1–5 di-scale linear dari 20% ke 100%
 * bobot aturan (tingkat 1 = 20%, ..., tingkat 5 = 100%).
 */
export function bobotKejadian(
  aturan: KemahKerjaAturanPelanggaran,
  kejadian: KemahKerjaKejadianPelanggaran,
): number {
  const tingkat = Number(kejadian.keparahan);
  if (Number.isInteger(tingkat) && tingkat >= 1 && tingkat <= 5) {
    return (aturan.bobot * tingkat) / 5;
  }
  return aturan.bobot;
}

export interface RekapPengukuranKelompok {
  kelompok: KemahKerjaKelompok;
  jumlahAnggota: number;
  pool: number;
  totalPersen: number;
  totalPotongan: number;
  sisa: number;
  /** Nilai akhir tiap anggota kelompok untuk sesi pengukuran hari ini. */
  nilaiAnggota: Record<number, number>;
}

export interface RekapSesi {
  pool: number;
  totalPersen: number;
  totalPotongan: number;
  sisa: number;
  /** Nilai tiap mahasiswa (key: mahasiswa_id) untuk sesi ini. */
  nilai: Record<number, number>;
}

export interface RekapHari {
  hari_ke: number;
  tanggal: string;
  pengukuranKelompok: RekapPengukuranKelompok[];
  /** Nilai lapangan (pengukuran) tiap mahasiswa (key: mahasiswa_id). */
  pengukuran: Record<number, number>;
  laporan: RekapSesi;
}

export interface RingkasanAkhirMahasiswa {
  pengukuran: number;
  laporan: number;
}

export interface RekapKegiatan {
  hari: RekapHari[];
  akhir: Record<number, RingkasanAkhirMahasiswa>;
}

export function hitungRekapHari(input: {
  hariKe: number;
  tanggal: string;
  aturanList: KemahKerjaAturanPelanggaran[];
  kejadianList: KemahKerjaKejadianPelanggaran[];
  alokasiList: KemahKerjaAlokasiHarian[];
  kelompokList: KemahKerjaKelompok[];
  pesertaList: KemahKerjaPeserta[];
}): RekapHari {
  const {
    hariKe,
    tanggal,
    aturanList,
    kejadianList,
    alokasiList,
    kelompokList,
    pesertaList,
  } = input;
  const aturanById = new Map(aturanList.map((aturan) => [aturan.id, aturan]));
  const kejadianHariIni = kejadianList.filter((item) => item.hari_ke === hariKe);
  const alokasiMap = new Map(
    alokasiList.map((item) => [`${item.hari_ke}:${item.kelompok_id}`, item]),
  );

  // ---- Pengukuran: pool per kelompok = 100 × jumlah anggota ----
  const nilaiPengukuran: Record<number, number> = {};
  for (const peserta of pesertaList) {
    nilaiPengukuran[peserta.mahasiswa_id] = 100;
  }

  const pengukuranKelompok: RekapPengukuranKelompok[] = kelompokList.map(
    (kelompok) => {
      const anggota = pesertaList.filter(
        (peserta) => peserta.kelompok_id === kelompok.id,
      );
      const pool = 100 * anggota.length;
      const potonganAnggota: Record<number, number> = {};
      for (const peserta of anggota) potonganAnggota[peserta.mahasiswa_id] = 0;

      let totalPersen = 0;
      let totalPotongan = 0;

      const kejadianKelompok = kejadianHariIni.filter(
        (item) => item.sesi === "pengukuran" && item.kelompok_id === kelompok.id,
      );

      for (const kejadian of kejadianKelompok) {
        const aturan = aturanById.get(kejadian.aturan_id);
        if (!aturan) continue;

        const bobot = bobotKejadian(aturan, kejadian);
        totalPersen += bobot;
        totalPotongan += (pool * bobot) / 100;
      }

      // Pembagian global untuk total potongan kelompok pada hari ini.
      if (anggota.length > 0 && totalPotongan > 0) {
        const alokasi = alokasiMap.get(`${hariKe}:${kelompok.id}`);
        const bobotPerAnggota = anggota.map((peserta) => ({
          id: peserta.mahasiswa_id,
          bobot: Math.max(
            0,
            Number(alokasi?.bobot_anggota[String(peserta.mahasiswa_id)] ?? 0) || 0,
          ),
        }));
        const totalBobot = bobotPerAnggota.reduce(
          (sum, item) => sum + item.bobot,
          0,
        );

        if (alokasi?.alokasi === "anggota" && totalBobot > 0) {
          for (const item of bobotPerAnggota) {
            potonganAnggota[item.id] +=
              totalPotongan * (item.bobot / totalBobot);
          }
        } else {
          for (const peserta of anggota) {
            potonganAnggota[peserta.mahasiswa_id] +=
              totalPotongan / anggota.length;
          }
        }
      }

      const nilaiAnggota: Record<number, number> = {};
      let sisa = 0;
      for (const peserta of anggota) {
        const nilai = Math.max(0, 100 - potonganAnggota[peserta.mahasiswa_id]);
        nilaiAnggota[peserta.mahasiswa_id] = nilai;
        nilaiPengukuran[peserta.mahasiswa_id] = nilai;
        sisa += nilai;
      }

      return {
        kelompok,
        jumlahAnggota: anggota.length,
        pool,
        totalPersen,
        totalPotongan,
        sisa,
        nilaiAnggota,
      };
    },
  );

  // ---- Laporan progress harian: pool angkatan = 100 × total peserta ----
  const poolLaporan = 100 * pesertaList.length;
  const potonganLaporan: Record<number, number> = {};
  for (const peserta of pesertaList) {
    potonganLaporan[peserta.mahasiswa_id] = 0;
  }

  let totalPersenLaporan = 0;
  let totalPotonganLaporan = 0;

  const kejadianLaporan = kejadianHariIni.filter(
    (item) => item.sesi === "laporan",
  );

  for (const kejadian of kejadianLaporan) {
    const aturan = aturanById.get(kejadian.aturan_id);
    if (!aturan) continue;

    const bobot = bobotKejadian(aturan, kejadian);
    totalPersenLaporan += bobot;
    const potongan = (poolLaporan * bobot) / 100;
    totalPotonganLaporan += potongan;

    if (pesertaList.length === 0) continue;

    if (kejadian.alokasi === "kelompok" && kejadian.kelompok_id !== null) {
      const anggota = pesertaList.filter(
        (peserta) => peserta.kelompok_id === kejadian.kelompok_id,
      );
      if (anggota.length > 0) {
        const bobotPerAnggota = anggota.map((peserta) => ({
          id: peserta.mahasiswa_id,
          bobot: Math.max(
            0,
            Number(kejadian.bobot_anggota[String(peserta.mahasiswa_id)] ?? 0) || 0,
          ),
        }));
        const totalBobot = bobotPerAnggota.reduce(
          (sum, item) => sum + item.bobot,
          0,
        );

        if (totalBobot > 0) {
          for (const item of bobotPerAnggota) {
            potonganLaporan[item.id] +=
              potongan * (item.bobot / totalBobot);
          }
        } else {
          for (const peserta of anggota) {
            potonganLaporan[peserta.mahasiswa_id] += potongan / anggota.length;
          }
        }
        continue;
      }
    }

    // Default / fallback: dibagi rata seluruh angkatan.
    for (const peserta of pesertaList) {
      potonganLaporan[peserta.mahasiswa_id] += potongan / pesertaList.length;
    }
  }

  const nilaiLaporan: Record<number, number> = {};
  let sisaLaporan = 0;
  for (const peserta of pesertaList) {
    const nilai = Math.max(0, 100 - potonganLaporan[peserta.mahasiswa_id]);
    nilaiLaporan[peserta.mahasiswa_id] = nilai;
    sisaLaporan += nilai;
  }

  return {
    hari_ke: hariKe,
    tanggal,
    pengukuranKelompok,
    pengukuran: nilaiPengukuran,
    laporan: {
      pool: poolLaporan,
      totalPersen: totalPersenLaporan,
      totalPotongan: totalPotonganLaporan,
      sisa: sisaLaporan,
      nilai: nilaiLaporan,
    },
  };
}

export function hitungRekapKegiatan(input: {
  kegiatan: KemahKerja;
  aturanList: KemahKerjaAturanPelanggaran[];
  kejadianList: KemahKerjaKejadianPelanggaran[];
  alokasiList: KemahKerjaAlokasiHarian[];
  kelompokList: KemahKerjaKelompok[];
  pesertaList: KemahKerjaPeserta[];
}): RekapKegiatan {
  const {
    kegiatan,
    aturanList,
    kejadianList,
    alokasiList,
    kelompokList,
    pesertaList,
  } = input;

  const hari = daftarHariKegiatan(kegiatan).map((sesi) =>
    hitungRekapHari({
      hariKe: sesi.hari_ke,
      tanggal: sesi.tanggal,
      aturanList,
      kejadianList,
      alokasiList,
      kelompokList,
      pesertaList,
    }),
  );

  const jumlahHari = hari.length || 1;
  const akhir: Record<number, RingkasanAkhirMahasiswa> = {};

  for (const peserta of pesertaList) {
    const id = peserta.mahasiswa_id;
    const totalPengukuran = hari.reduce(
      (sum, item) => sum + (item.pengukuran[id] ?? 100),
      0,
    );
    const totalLaporan = hari.reduce(
      (sum, item) => sum + (item.laporan.nilai[id] ?? 100),
      0,
    );
    const rataPengukuran = totalPengukuran / jumlahHari;
    const rataLaporan = totalLaporan / jumlahHari;

    akhir[id] = {
      pengukuran: rataPengukuran,
      laporan: rataLaporan,
    };
  }

  return { hari, akhir };
}
