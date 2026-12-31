import { Fragment, useEffect, useMemo, useState } from "react";
import {
  kemahKerjaService,
  mahasiswaService,
  type KemahKerjaAlokasiHarian,
  type KemahKerjaAturanPelanggaran,
  type KemahKerjaKejadianPelanggaran,
  type KemahKerjaKelompok,
  type KemahKerjaPeserta,
  type Mahasiswa,
} from "@/services";
import { useKemahKerjaOutlet } from "@/hooks/useKemahKerjaOutlet";
import { ActionIconButton } from "@/components/ui/ActionIconButton";
import { Button } from "@/components/ui/Buttons";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import {
  MobileActions,
  MobileCard,
  MobileCardList,
  MobileEmpty,
  MobileField,
} from "@/components/ui/MobileCardList";
import { Select } from "@/components/ui/Select";
import KemahKerjaKelompokModal from "@/components/kemahKerja/KemahKerjaKelompokModal";
import { hitungRekapKegiatan } from "@/utils/kemahKerja";

function formatNilai(nilai: number): string {
  return nilai.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

async function fetchMahasiswaAngkatan(angkatan: number): Promise<Mahasiswa[]> {
  const all: Mahasiswa[] = [];
  let page = 1;

  while (true) {
    const response = await mahasiswaService.getAll({
      angkatan,
      role: "mahasiswa",
      status: "active",
      page,
      perPage: 100,
      sorts: [{ column: "nama", direction: "asc" }],
    });
    all.push(...response.data);
    if (page >= response.meta.last_page) break;
    page += 1;
  }

  return all;
}

export default function KemahKerjaPeserta() {
  const { kegiatan } = useKemahKerjaOutlet();

  const [pesertaList, setPesertaList] = useState<KemahKerjaPeserta[]>([]);
  const [kelompokList, setKelompokList] = useState<KemahKerjaKelompok[]>([]);
  const [aturanList, setAturanList] = useState<KemahKerjaAturanPelanggaran[]>([]);
  const [kejadianList, setKejadianList] = useState<
    KemahKerjaKejadianPelanggaran[]
  >([]);
  const [alokasiList, setAlokasiList] = useState<KemahKerjaAlokasiHarian[]>([]);
  const [mahasiswaList, setMahasiswaList] = useState<Mahasiswa[]>([]);
  const [mahasiswaError, setMahasiswaError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMahasiswa, setIsLoadingMahasiswa] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isKelompokModalOpen, setIsKelompokModalOpen] = useState(false);
  const [addAngkatan, setAddAngkatan] = useState(() => String(kegiatan.angkatan));
  const [addSearch, setAddSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [addError, setAddError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const [savingPesertaId, setSavingPesertaId] = useState<number | null>(null);
  const [removeTarget, setRemoveTarget] = useState<KemahKerjaPeserta | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

  const reload = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      kemahKerjaService.listPeserta(kegiatan.slug),
      kemahKerjaService.listKelompok(kegiatan.slug),
      kemahKerjaService.listAturan(kegiatan.slug),
      kemahKerjaService.listKejadian(kegiatan.slug),
      kemahKerjaService.listAlokasi(kegiatan.slug),
    ])
      .then(([peserta, kelompok, aturan, kejadian, alokasi]) => {
        if (cancelled) return;
        setPesertaList(peserta);
        setKelompokList(kelompok);
        setAturanList(aturan);
        setKejadianList(kejadian);
        setAlokasiList(alokasi);
      })
      .catch(() => {
        // Error ditangani modal global.
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [kegiatan.slug, reloadKey]);

  const isAngkatanValid = /^\d{4}$/.test(addAngkatan.trim());

  useEffect(() => {
    if (!isAddOpen || !isAngkatanValid) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      setIsLoadingMahasiswa(true);
      setMahasiswaError(null);
      fetchMahasiswaAngkatan(Number(addAngkatan.trim()))
        .then((data) => {
          if (cancelled) return;
          setMahasiswaList(data);
          setSelectedIds(new Set());
        })
        .catch(() => {
          if (cancelled) return;
          setMahasiswaList([]);
          setMahasiswaError(
            "Gagal memuat data mahasiswa dari server. Pastikan backend berjalan untuk menambah peserta.",
          );
        })
        .finally(() => {
          if (!cancelled) setIsLoadingMahasiswa(false);
        });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [addAngkatan, isAddOpen, isAngkatanValid]);

  const registeredIds = useMemo(
    () => new Set(pesertaList.map((peserta) => peserta.mahasiswa_id)),
    [pesertaList],
  );

  const availableStudents = useMemo(
    () => mahasiswaList.filter((mahasiswa) => !registeredIds.has(mahasiswa.id)),
    [mahasiswaList, registeredIds],
  );

  const filteredAvailable = useMemo(() => {
    const query = addSearch.trim().toLowerCase();
    if (!query) return availableStudents;
    return availableStudents.filter(
      (mahasiswa) =>
        mahasiswa.nama.toLowerCase().includes(query) ||
        String(mahasiswa.nim).includes(query),
    );
  }, [availableStudents, addSearch]);

  const adaNilai = aturanList.length > 0;

  const groupedPeserta = useMemo(() => {
    const groups = kelompokList.map((kelompok) => ({
      key: String(kelompok.id),
      nama: kelompok.nama,
      peserta: [] as KemahKerjaPeserta[],
    }));
    const groupByKelompokId = new Map(
      kelompokList.map((kelompok, index) => [kelompok.id, groups[index]]),
    );
    const unassigned = {
      key: "unassigned",
      nama: "Belum ada kelompok",
      peserta: [] as KemahKerjaPeserta[],
    };

    for (const peserta of pesertaList) {
      const group =
        peserta.kelompok_id !== null
          ? groupByKelompokId.get(peserta.kelompok_id)
          : undefined;
      (group ?? unassigned).peserta.push(peserta);
    }

    return [...groups, unassigned]
      .filter((group) => group.peserta.length > 0)
      .map((group) => ({
        ...group,
        peserta: [...group.peserta].sort((a, b) =>
          String(a.nim).localeCompare(String(b.nim), "id", { numeric: true }),
        ),
      }));
  }, [pesertaList, kelompokList]);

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

  const openAdd = () => {
    setAddAngkatan(String(kegiatan.angkatan));
    setAddSearch("");
    setSelectedIds(new Set());
    setAddError(null);
    setMahasiswaList([]);
    setMahasiswaError(null);
    setIsLoadingMahasiswa(true);
    setIsAddOpen(true);
  };

  const toggleSelected = (id: number, checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const allFilteredSelected =
    filteredAvailable.length > 0 &&
    filteredAvailable.every((mahasiswa) => selectedIds.has(mahasiswa.id));

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      for (const mahasiswa of filteredAvailable) {
        if (checked) next.add(mahasiswa.id);
        else next.delete(mahasiswa.id);
      }
      return next;
    });
  };

  const handleAdd = async () => {
    const inputs = availableStudents
      .filter((mahasiswa) => selectedIds.has(mahasiswa.id))
      .map((mahasiswa) => ({
        mahasiswa_id: mahasiswa.id,
        nama: mahasiswa.nama,
        nim: mahasiswa.nim,
      }));

    if (inputs.length === 0) {
      setAddError("Pilih minimal satu mahasiswa.");
      return;
    }

    setIsAdding(true);
    setAddError(null);
    try {
      await kemahKerjaService.addPeserta(kegiatan.slug, inputs);
      setIsAddOpen(false);
      reload();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "Gagal menambah peserta.");
    } finally {
      setIsAdding(false);
    }
  };

  const handleChangeKelompok = async (
    peserta: KemahKerjaPeserta,
    value: string,
  ) => {
    setSavingPesertaId(peserta.id);
    try {
      await kemahKerjaService.updatePesertaKelompok(
        kegiatan.slug,
        peserta.id,
        value ? Number(value) : null,
      );
      reload();
    } catch {
      // Error ditangani modal global.
    } finally {
      setSavingPesertaId(null);
    }
  };

  const handleRemove = async () => {
    if (!removeTarget) return;
    setIsRemoving(true);
    try {
      await kemahKerjaService.removePeserta(kegiatan.slug, removeTarget.id);
      setRemoveTarget(null);
      reload();
    } catch {
      // Error ditangani modal global.
    } finally {
      setIsRemoving(false);
    }
  };

  const kelompokOptions = [
    { value: "", label: "Belum ada kelompok" },
    ...kelompokList.map((kelompok) => ({
      value: String(kelompok.id),
      label: kelompok.nama,
    })),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-(--md-sys-color-on-surface)">
            Peserta Kemah Kerja
          </h2>
          <p className="text-sm text-(--md-sys-color-on-surface-variant)">
            Daftarkan mahasiswa angkatan {kegiatan.angkatan} dan bagi mereka ke kelompok.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outlined"
            onClick={() => setIsKelompokModalOpen(true)}
          >
            Pengaturan Kelompok
          </Button>
          <Button size="sm" onClick={openAdd}>
            + Tambah Peserta
          </Button>
        </div>
      </div>

      {mahasiswaError && (
        <p className="rounded-(--md-sys-shape-corner-medium) bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          {mahasiswaError}
        </p>
      )}

      {isLoading ? (
        <p className="text-sm text-(--md-sys-color-on-surface-variant)">Memuat...</p>
      ) : pesertaList.length === 0 ? (
        <MobileEmpty>
          Belum ada peserta terdaftar. Klik &ldquo;Tambah Peserta&rdquo; untuk memilih
          mahasiswa angkatan {kegiatan.angkatan}.
        </MobileEmpty>
      ) : (
        <>
          {!adaNilai && (
            <p className="text-xs text-(--md-sys-color-on-surface-variant)">
              Kolom nilai akan muncul setelah aturan pelanggaran ditambahkan di tab
              Penilaian.
            </p>
          )}

          <Card variant="outlined" className="hidden overflow-hidden p-0 md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-(--md-sys-color-surface-container-high) text-xs uppercase text-(--md-sys-color-on-surface-variant)">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3">Nama</th>
                    <th className="whitespace-nowrap px-4 py-3 text-center">NIM</th>
                    <th className="whitespace-nowrap px-4 py-3 text-center">Kelompok</th>
                    {adaNilai && (
                      <>
                        <th className="whitespace-nowrap px-4 py-3 text-center">
                          Nilai Lapangan
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-center">
                          Nilai Evaluasi
                        </th>
                      </>
                    )}
                    <th className="whitespace-nowrap px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {groupedPeserta.map((group) => (
                    <Fragment key={group.key}>
                      <tr className="border-t border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-low)">
                        <td
                          colSpan={3 + (adaNilai ? 2 : 0) + 1}
                          className="px-4 py-2 text-xs font-semibold text-(--md-sys-color-on-surface)"
                        >
                          {group.nama}
                          <span className="ml-2 font-normal text-(--md-sys-color-on-surface-variant)">
                            {group.peserta.length} mahasiswa
                          </span>
                        </td>
                      </tr>
                      {group.peserta.map((peserta) => {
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
                            <td className="px-4 py-3 text-center">
                              <Select
                                aria-label={`Kelompok ${peserta.nama}`}
                                value={
                                  peserta.kelompok_id
                                    ? String(peserta.kelompok_id)
                                    : ""
                                }
                                onValueChange={(value) =>
                                  handleChangeKelompok(peserta, value)
                                }
                                options={kelompokOptions}
                                disabled={savingPesertaId === peserta.id}
                                className="min-w-44"
                              />
                            </td>
                            {adaNilai && (
                              <>
                                <td className="whitespace-nowrap px-4 py-3 text-center tabular-nums text-(--md-sys-color-on-surface)">
                                  {formatNilai(ringkasan?.pengukuran ?? 100)}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-center tabular-nums text-(--md-sys-color-on-surface)">
                                  {formatNilai(ringkasan?.laporan ?? 100)}
                                </td>
                              </>
                            )}
                            <td className="px-4 py-3">
                              <div className="flex justify-end">
                                <ActionIconButton
                                  symbol="🗑"
                                  label={`Keluarkan ${peserta.nama}`}
                                  tone="danger"
                                  onClick={() => setRemoveTarget(peserta)}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <MobileCardList>
            {groupedPeserta.map((group) => (
              <div key={group.key} className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-1 pt-1">
                  <h3 className="text-sm font-semibold text-(--md-sys-color-on-surface)">
                    {group.nama}
                  </h3>
                  <span className="text-xs text-(--md-sys-color-on-surface-variant)">
                    {group.peserta.length} mahasiswa
                  </span>
                </div>
                {group.peserta.map((peserta) => {
                  const ringkasan = rekap.akhir[peserta.mahasiswa_id];
                  return (
                    <MobileCard key={peserta.id}>
                      <p className="font-semibold text-(--md-sys-color-on-surface)">
                        {peserta.nama}
                      </p>
                      <div className="mt-2 space-y-2">
                        <MobileField label="NIM">{peserta.nim}</MobileField>
                      </div>
                      <div className="mt-3">
                        <Select
                          label="Kelompok"
                          value={
                            peserta.kelompok_id
                              ? String(peserta.kelompok_id)
                              : ""
                          }
                          onValueChange={(value) =>
                            handleChangeKelompok(peserta, value)
                          }
                          options={kelompokOptions}
                          disabled={savingPesertaId === peserta.id}
                        />
                      </div>
                      {adaNilai && (
                        <div className="mt-3 space-y-1 border-t border-(--md-sys-color-outline-variant) pt-2">
                          <MobileField label="Nilai Lapangan">
                            {formatNilai(ringkasan?.pengukuran ?? 100)}
                          </MobileField>
                          <MobileField label="Nilai Evaluasi">
                            {formatNilai(ringkasan?.laporan ?? 100)}
                          </MobileField>
                        </div>
                      )}
                      <MobileActions>
                        <ActionIconButton
                          symbol="🗑"
                          label={`Keluarkan ${peserta.nama}`}
                          tone="danger"
                          onClick={() => setRemoveTarget(peserta)}
                        />
                      </MobileActions>
                    </MobileCard>
                  );
                })}
              </div>
            ))}
          </MobileCardList>
        </>
      )}

      <Dialog
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Tambah Peserta"
        className="sm:max-w-lg"
      >
        <div className="space-y-4">
          {addError && <p className="text-xs text-red-500">{addError}</p>}

          <div>
            <Input
              label="Filter Angkatan"
              type="number"
              inputMode="numeric"
              value={addAngkatan}
              onChange={(event) => {
                setAddAngkatan(event.target.value);
                setMahasiswaList([]);
                setMahasiswaError(null);
                setIsLoadingMahasiswa(true);
                setSelectedIds(new Set());
              }}
              placeholder="2024"
            />
            <p className="mt-1 text-xs text-(--md-sys-color-on-surface-variant)">
              Menampilkan mahasiswa aktif dari angkatan yang dipilih.
            </p>
          </div>

          {!isAngkatanValid ? (
            <p className="text-sm text-(--md-sys-color-on-surface-variant)">
              Masukkan angkatan 4 digit, mis. 2024.
            </p>
          ) : isLoadingMahasiswa ? (
            <p className="text-sm text-(--md-sys-color-on-surface-variant)">
              Memuat mahasiswa angkatan {addAngkatan.trim()}...
            </p>
          ) : mahasiswaError ? (
            <p className="text-sm text-red-500">{mahasiswaError}</p>
          ) : availableStudents.length === 0 ? (
            <p className="text-sm text-(--md-sys-color-on-surface-variant)">
              {mahasiswaList.length === 0
                ? `Tidak ada mahasiswa aktif angkatan ${addAngkatan.trim()}.`
                : "Semua mahasiswa angkatan ini sudah terdaftar sebagai peserta."}
            </p>
          ) : (
            <>
              <Input
                aria-label="Cari mahasiswa"
                placeholder="Cari nama atau NIM..."
                value={addSearch}
                onChange={(event) => setAddSearch(event.target.value)}
              />
              <div className="flex items-center justify-between gap-2">
                <Checkbox
                  label={`Pilih semua (${filteredAvailable.length})`}
                  checked={allFilteredSelected}
                  disabled={filteredAvailable.length === 0}
                  onCheckedChange={toggleSelectAll}
                />
                {selectedIds.size > 0 && (
                  <span className="text-xs text-(--md-sys-color-on-surface-variant)">
                    {selectedIds.size} dipilih
                  </span>
                )}
              </div>
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {filteredAvailable.length === 0 ? (
                  <p className="text-sm text-(--md-sys-color-on-surface-variant)">
                    Tidak ada mahasiswa yang cocok.
                  </p>
                ) : (
                  filteredAvailable.map((mahasiswa) => (
                    <Checkbox
                      key={mahasiswa.id}
                      label={`${mahasiswa.nama} (${mahasiswa.nim})`}
                      checked={selectedIds.has(mahasiswa.id)}
                      onCheckedChange={(checked) =>
                        toggleSelected(mahasiswa.id, checked)
                      }
                    />
                  ))
                )}
              </div>
            </>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              variant="text"
              onClick={() => setIsAddOpen(false)}
              disabled={isAdding}
            >
              Batal
            </Button>
            <Button
              onClick={handleAdd}
              disabled={
                isAdding ||
                !isAngkatanValid ||
                isLoadingMahasiswa ||
                mahasiswaError !== null ||
                selectedIds.size === 0
              }
            >
              {isAdding
                ? "Menambahkan..."
                : `Tambahkan${selectedIds.size > 0 ? ` (${selectedIds.size})` : ""}`}
            </Button>
          </div>
        </div>
      </Dialog>

      {isKelompokModalOpen && (
        <KemahKerjaKelompokModal
          kegiatanSlug={kegiatan.slug}
          onClose={() => setIsKelompokModalOpen(false)}
          onSaved={reload}
        />
      )}

      <Dialog
        isOpen={removeTarget !== null}
        onClose={() => setRemoveTarget(null)}
        title="Keluarkan Peserta"
      >
        <div className="space-y-4">
          <p className="text-sm text-(--md-sys-color-on-surface)">
            Keluarkan <strong>{removeTarget?.nama}</strong> dari kegiatan ini? Nilai
            individu peserta ini juga akan dihapus.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="text"
              onClick={() => setRemoveTarget(null)}
              disabled={isRemoving}
            >
              Batal
            </Button>
            <Button
              onClick={handleRemove}
              disabled={isRemoving}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {isRemoving ? "Mengeluarkan..." : "Keluarkan"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
