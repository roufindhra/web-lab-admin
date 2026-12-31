import { useMemo, useState } from "react";
import type {
  KemahKerja,
  KemahKerjaAlokasiHarian,
  KemahKerjaAturanPelanggaran,
  KemahKerjaKejadianPelanggaran,
  KemahKerjaKelompok,
  KemahKerjaPeserta,
} from "@/services";
import {
  daftarHariKegiatan,
  hitungRekapKegiatan,
} from "@/utils/kemahKerja";
import { formatTanggal } from "@/utils/format-date";
import { Card } from "@/components/ui/Card";
import {
  MobileCard,
  MobileCardList,
  MobileField,
} from "@/components/ui/MobileCardList";
import { Select } from "@/components/ui/Select";

function formatNilai(nilai: number): string {
  return nilai.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

export default function RekapNilaiSection({
  kegiatan,
  aturanList,
  kejadianList,
  alokasiList,
  kelompokList,
  pesertaList,
}: {
  kegiatan: KemahKerja;
  aturanList: KemahKerjaAturanPelanggaran[];
  kejadianList: KemahKerjaKejadianPelanggaran[];
  alokasiList: KemahKerjaAlokasiHarian[];
  kelompokList: KemahKerjaKelompok[];
  pesertaList: KemahKerjaPeserta[];
}) {
  const hariList = useMemo(() => daftarHariKegiatan(kegiatan), [kegiatan]);
  const [hariKe, setHariKe] = useState(1);
  const hariAktif = Math.min(hariKe, hariList.length);

  const rekap = useMemo(
    () =>
      hitungRekapKegiatan({
        kegiatan,
        aturanList,
        kejadianList,
        alokasiList,
        kelompokList,
        pesertaList,
      }),
    [kegiatan, aturanList, kejadianList, alokasiList, kelompokList, pesertaList],
  );

  const rekapHari = rekap.hari[hariAktif - 1];

  const kelompokById = useMemo(
    () => new Map(kelompokList.map((kelompok) => [kelompok.id, kelompok])),
    [kelompokList],
  );

  const pesertaTerurut = useMemo(() => {
    const groupOrder = new Map(
      kelompokList.map((kelompok, index) => [kelompok.id, index]),
    );
    const unassignedOrder = kelompokList.length;

    return [...pesertaList].sort((a, b) => {
      const orderA =
        a.kelompok_id !== null
          ? (groupOrder.get(a.kelompok_id) ?? unassignedOrder)
          : unassignedOrder;
      const orderB =
        b.kelompok_id !== null
          ? (groupOrder.get(b.kelompok_id) ?? unassignedOrder)
          : unassignedOrder;
      if (orderA !== orderB) return orderA - orderB;
      return String(a.nim).localeCompare(String(b.nim), "id", { numeric: true });
    });
  }, [pesertaList, kelompokList]);

  const namaKelompok = (peserta: KemahKerjaPeserta) => {
    if (peserta.kelompok_id === null) return "Belum ada kelompok";
    return kelompokById.get(peserta.kelompok_id)?.nama ?? "-";
  };

  if (pesertaList.length === 0) {
    return (
      <p className="rounded-(--md-sys-shape-corner-medium) border border-dashed border-(--md-sys-color-outline-variant) px-4 py-10 text-center text-sm text-(--md-sys-color-on-surface-variant)">
        Belum ada peserta. Tambahkan peserta untuk melihat rekap nilai.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {aturanList.length === 0 && (
        <p className="rounded-(--md-sys-shape-corner-medium) bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          Belum ada aturan pelanggaran. Semua nilai untuk sementara dianggap 100.
        </p>
      )}

      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-(--md-sys-color-on-surface)">
              Rekap Nilai Harian
            </h3>
            <p className="text-sm text-(--md-sys-color-on-surface-variant)">
              Nilai lapangan dan nilai evaluasi per hari. Kuota direset setiap
              hari.
            </p>
          </div>
          <Select
            label="Hari"
            value={String(hariAktif)}
            onValueChange={(value) => setHariKe(Number(value))}
            options={hariList.map((sesi) => ({
              value: String(sesi.hari_ke),
              label: `Hari ${sesi.hari_ke} · ${formatTanggal(sesi.tanggal)}`,
            }))}
            containerClassName="w-full sm:w-56"
          />
        </div>

        <Card variant="outlined" className="hidden overflow-hidden p-0 md:block">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-(--md-sys-color-surface-container-high) text-xs uppercase text-(--md-sys-color-on-surface-variant)">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3">Nama</th>
                  <th className="whitespace-nowrap px-4 py-3 text-center">NIM</th>
                  <th className="whitespace-nowrap px-4 py-3 text-center">Kelompok</th>
                  <th className="whitespace-nowrap px-4 py-3 text-center">
                    Nilai Lapangan
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 text-center">
                    Nilai Evaluasi
                  </th>
                </tr>
              </thead>
              <tbody>
                {pesertaTerurut.map((peserta) => {
                  const id = peserta.mahasiswa_id;
                  const nilaiLapangan = rekapHari?.pengukuran[id] ?? 100;
                  const nilaiEvaluasi = rekapHari?.laporan.nilai[id] ?? 100;
                  return (
                    <tr
                      key={peserta.id}
                      className="border-t border-(--md-sys-color-outline-variant) transition-colors hover:bg-(--md-sys-color-surface-container-high)"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-(--md-sys-color-on-surface)">
                        {peserta.nama}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center tabular-nums text-(--md-sys-color-on-surface)">
                        {peserta.nim}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center tabular-nums text-(--md-sys-color-on-surface)">
                        {namaKelompok(peserta)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center tabular-nums text-(--md-sys-color-on-surface)">
                        {formatNilai(nilaiLapangan)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center tabular-nums text-(--md-sys-color-on-surface)">
                        {formatNilai(nilaiEvaluasi)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <MobileCardList>
          {pesertaTerurut.map((peserta) => {
            const id = peserta.mahasiswa_id;
            const nilaiLapangan = rekapHari?.pengukuran[id] ?? 100;
            const nilaiEvaluasi = rekapHari?.laporan.nilai[id] ?? 100;
            return (
              <MobileCard key={peserta.id}>
                <p className="font-semibold text-(--md-sys-color-on-surface)">
                  {peserta.nama}
                </p>
                <div className="mt-2 space-y-1">
                  <MobileField label="NIM">{peserta.nim}</MobileField>
                  <MobileField label="Kelompok">
                    {namaKelompok(peserta)}
                  </MobileField>
                  <MobileField label="Nilai Lapangan">
                    {formatNilai(nilaiLapangan)}
                  </MobileField>
                  <MobileField label="Nilai Evaluasi">
                    {formatNilai(nilaiEvaluasi)}
                  </MobileField>
                </div>
              </MobileCard>
            );
          })}
        </MobileCardList>
      </div>

      <div className="space-y-3">
        <div>
          <h3 className="text-base font-bold text-(--md-sys-color-on-surface)">
            Rata-rata Nilai Kegiatan
          </h3>
          <p className="text-sm text-(--md-sys-color-on-surface-variant)">
            Rata-rata seluruh hari untuk nilai lapangan dan nilai evaluasi.
          </p>
        </div>

        <Card variant="outlined" className="hidden overflow-hidden p-0 md:block">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-(--md-sys-color-surface-container-high) text-xs uppercase text-(--md-sys-color-on-surface-variant)">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3">Nama</th>
                  <th className="whitespace-nowrap px-4 py-3 text-center">NIM</th>
                  <th className="whitespace-nowrap px-4 py-3 text-center">Kelompok</th>
                  <th className="whitespace-nowrap px-4 py-3 text-center">
                    Rata-rata Nilai Lapangan
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 text-center">
                    Rata-rata Nilai Evaluasi
                  </th>
                </tr>
              </thead>
              <tbody>
                {pesertaTerurut.map((peserta) => {
                  const ringkasan = rekap.akhir[peserta.mahasiswa_id];
                  return (
                    <tr
                      key={peserta.id}
                      className="border-t border-(--md-sys-color-outline-variant) transition-colors hover:bg-(--md-sys-color-surface-container-high)"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-(--md-sys-color-on-surface)">
                        {peserta.nama}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center tabular-nums text-(--md-sys-color-on-surface)">
                        {peserta.nim}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center tabular-nums text-(--md-sys-color-on-surface)">
                        {namaKelompok(peserta)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center tabular-nums text-(--md-sys-color-on-surface)">
                        {formatNilai(ringkasan?.pengukuran ?? 100)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center tabular-nums text-(--md-sys-color-on-surface)">
                        {formatNilai(ringkasan?.laporan ?? 100)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <MobileCardList>
          {pesertaTerurut.map((peserta) => {
            const ringkasan = rekap.akhir[peserta.mahasiswa_id];
            return (
              <MobileCard key={peserta.id}>
                <p className="font-semibold text-(--md-sys-color-on-surface)">
                  {peserta.nama}
                </p>
                <div className="mt-2 space-y-1">
                  <MobileField label="NIM">{peserta.nim}</MobileField>
                  <MobileField label="Kelompok">
                    {namaKelompok(peserta)}
                  </MobileField>
                  <MobileField label="Rata-rata Nilai Lapangan">
                    {formatNilai(ringkasan?.pengukuran ?? 100)}
                  </MobileField>
                  <MobileField label="Rata-rata Nilai Evaluasi">
                    {formatNilai(ringkasan?.laporan ?? 100)}
                  </MobileField>
                </div>
              </MobileCard>
            );
          })}
        </MobileCardList>
      </div>
    </div>
  );
}
