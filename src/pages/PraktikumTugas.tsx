import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { usePraktikumOutlet } from "@/hooks/usePraktikumOutlet";
import {
  praktikumService,
  tugasService,
  type ApiTugas,
  type Pertemuan,
  type TugasInput,
} from "@/services";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Buttons";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ActionIconButton } from "@/components/ui/ActionIconButton";
import { TugasFormDialog } from "@/components/tugas/TugasFormDialog";
import { TugasNilaiPanel } from "@/components/tugas/TugasNilaiPanel";
import { getFormErrorMessages } from "@/utils/errors";
import { formatTanggal } from "@/utils/format-date";
import {
  LABEL_CAKUPAN_TUGAS,
  LABEL_JENIS_TUGAS,
  LABEL_MODE_PENILAIAN,
  LABEL_STATUS_TUGAS,
  totalBobotTugas,
  type JenisTugas,
  type ModePenilaianTugas,
  type StatusTugas,
} from "@/utils/tugas";

interface FilterState {
  search: string;
  jenis: string;
  cakupan: string;
  pertemuan: string;
  plug: string;
  status: string;
  mode: string;
}

const FILTER_AWAL: FilterState = {
  search: "",
  jenis: "",
  cakupan: "",
  pertemuan: "",
  plug: "",
  status: "",
  mode: "",
};

const JENIS_TONE: Record<JenisTugas, BadgeTone> = {
  laporan_praktikum: "info",
  tugas: "success",
  proyek: "warning",
  lainnya: "neutral",
};

const STATUS_TONE: Record<StatusTugas, BadgeTone> = {
  draft: "neutral",
  aktif: "success",
  selesai: "info",
};

const MODE_TONE: Record<ModePenilaianTugas, BadgeTone> = {
  nilai: "info",
  persetujuan: "warning",
};

export default function PraktikumTugas() {
  const { slug } = useParams<{ slug: string }>();

  return <DaftarTugas key={slug} slug={slug} />;
}

function DaftarTugas({ slug }: { slug?: string }) {
  const { praktikum } = usePraktikumOutlet();
  const { isDosen, ampuPlugs, canAmpuPlug } = useAdminAuth();

  const [tugasList, setTugasList] = useState<ApiTugas[]>([]);
  const [pertemuanList, setPertemuanList] = useState<Pertemuan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [filter, setFilter] = useState<FilterState>(FILTER_AWAL);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ApiTugas | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ApiTugas | null>(null);

  useEffect(() => {
    if (!slug) return;

    let cancelled = false;

    tugasService
      .list(slug)
      .then((data) => {
        if (!cancelled) setTugasList(data);
      })
      .catch(() => {
        if (cancelled) return;
        // Error ditampilkan modal global; state lokal sebagai fallback halaman.
        setLoadError("Gagal memuat daftar tugas.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, reloadKey]);

  useEffect(() => {
    if (!slug) return;

    let cancelled = false;

    praktikumService
      .listPertemuan(slug)
      .then((data) => {
        if (!cancelled) setPertemuanList(data);
      })
      .catch(() => {
        if (!cancelled) setPertemuanList([]);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const plugsTersedia = praktikum.plugs.filter(
    (jadwal) =>
      isDosen || (ampuPlugs[slug ?? ""] ?? []).includes(jadwal.plug),
  );

  const plugOptions = [
    { value: "", label: "Semua plug" },
    ...praktikum.plugs.map((jadwal) => ({
      value: jadwal.plug,
      label: jadwal.plug,
    })),
  ];

  const plugAmpuOptions = plugsTersedia.map((jadwal) => ({
    value: jadwal.plug,
    label: jadwal.plug,
  }));

  const bisaBuat = isDosen || plugsTersedia.length > 0;

  const bolehKelola = (tugas: ApiTugas): boolean => {
    if (isDosen) return true;
    return tugas.plug !== null && canAmpuPlug(slug, tugas.plug);
  };

  const filteredList = useMemo(() => {
    const kata = filter.search.trim().toLowerCase();

    return tugasList.filter((tugas) => {
      if (
        kata !== "" &&
        !`${tugas.nama} ${tugas.deskripsi ?? ""}`
          .toLowerCase()
          .includes(kata)
      ) {
        return false;
      }
      if (filter.jenis !== "" && tugas.jenis !== filter.jenis) return false;
      if (filter.cakupan !== "" && tugas.cakupan !== filter.cakupan) {
        return false;
      }
      if (filter.status !== "" && tugas.status !== filter.status) return false;
      if (filter.mode !== "" && tugas.mode_penilaian !== filter.mode) {
        return false;
      }
      if (filter.pertemuan === "tanpa") {
        if (tugas.pertemuan_id !== null) return false;
      } else if (
        filter.pertemuan !== "" &&
        String(tugas.pertemuan_id) !== filter.pertemuan
      ) {
        return false;
      }
      if (filter.plug === "__semua__") {
        if (tugas.plug !== null) return false;
      } else if (filter.plug !== "" && tugas.plug !== filter.plug) {
        return false;
      }

      return true;
    });
  }, [tugasList, filter]);

  const adaFilter = Object.values(filter).some((value) => value !== "");

  const bukaTambah = () => {
    setEditing(null);
    setFormError(null);
    setDialogOpen(true);
  };

  const bukaEdit = (tugas: ApiTugas) => {
    setEditing(tugas);
    setFormError(null);
    setDialogOpen(true);
  };

  const tutupDialog = () => {
    setDialogOpen(false);
    setEditing(null);
    setFormError(null);
  };

  const handleSubmit = async (payload: TugasInput) => {
    if (!slug) return;

    try {
      if (editing) {
        const diperbarui = await tugasService.update(
          slug,
          editing.id,
          payload,
        );
        setTugasList((current) =>
          current.map((item) =>
            item.id === diperbarui.id ? diperbarui : item,
          ),
        );
      } else {
        const baru = await tugasService.create(slug, payload);
        setTugasList((current) => [baru, ...current]);
      }

      tutupDialog();
    } catch (err) {
      const messages = getFormErrorMessages(err);
      if (messages.length > 0) setFormError(messages.join(" "));
    }
  };

  const handleDelete = async (tugas: ApiTugas) => {
    if (!slug) return;

    if (
      !window.confirm(
        `Hapus tugas "${tugas.nama}"? Seluruh nilai tugas ini juga akan terhapus.`,
      )
    ) {
      return;
    }

    try {
      await tugasService.destroy(slug, tugas.id);
      setTugasList((current) => current.filter((item) => item.id !== tugas.id));
    } catch {
      // Error sudah ditampilkan otomatis di modal global.
    }
  };

  if (selected) {
    const plugUntukPenilaian = praktikum.plugs
      .filter(
        (jadwal) =>
          (isDosen ||
            (ampuPlugs[slug ?? ""] ?? []).includes(jadwal.plug)) &&
          (selected.plug === null || jadwal.plug === selected.plug),
      )
      .map((jadwal) => jadwal.plug);

    return (
      <TugasNilaiPanel
        key={selected.id}
        slug={slug ?? ""}
        tugas={selected}
        plugTersedia={plugUntukPenilaian}
        onBack={() => setSelected(null)}
        onChanged={() => setReloadKey((value) => value + 1)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="break-words text-lg font-bold text-(--md-sys-color-on-surface)">
            Tugas &amp; Laporan
          </h2>
          <p className="mt-1 text-sm text-(--md-sys-color-on-surface-variant)">
            Kelola tugas laporan, rubrik penilaian, dan persetujuan tugas.
          </p>
        </div>
        <Button
          variant="filled"
          onClick={bukaTambah}
          disabled={!bisaBuat}
          className="w-full sm:w-auto"
          title={
            bisaBuat
              ? undefined
              : "Anda belum mengampu plug mana pun di praktikum ini"
          }
        >
          + Tugas Baru
        </Button>
      </div>

      <Card variant="outlined" className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Cari tugas"
            type="search"
            value={filter.search}
            onChange={(event) =>
              setFilter((current) => ({
                ...current,
                search: event.target.value,
              }))
            }
            title="Nama atau deskripsi..."
          />
          <Select
            label="Jenis"
            value={filter.jenis}
            onValueChange={(value) =>
              setFilter((current) => ({ ...current, jenis: value }))
            }
            options={[
              { value: "", label: "Semua jenis" },
              ...Object.entries(LABEL_JENIS_TUGAS).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
          <Select
            label="Cakupan"
            value={filter.cakupan}
            onValueChange={(value) =>
              setFilter((current) => ({ ...current, cakupan: value }))
            }
            options={[
              { value: "", label: "Semua cakupan" },
              ...Object.entries(LABEL_CAKUPAN_TUGAS).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
          <Select
            label="Mode penilaian"
            value={filter.mode}
            onValueChange={(value) =>
              setFilter((current) => ({ ...current, mode: value }))
            }
            options={[
              { value: "", label: "Semua mode" },
              ...Object.entries(LABEL_MODE_PENILAIAN).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
          <Select
            label="Pertemuan"
            value={filter.pertemuan}
            onValueChange={(value) =>
              setFilter((current) => ({ ...current, pertemuan: value }))
            }
            options={[
              { value: "", label: "Semua pertemuan" },
              { value: "tanpa", label: "Tidak terikat pertemuan" },
              ...pertemuanList.map((item) => ({
                value: String(item.id),
                label: `Pertemuan ${item.nomor}${
                  item.materi?.materi_nama
                    ? ` — ${item.materi.materi_nama}`
                    : ""
                }`,
              })),
            ]}
          />
          <Select
            label="Plug"
            value={filter.plug}
            onValueChange={(value) =>
              setFilter((current) => ({ ...current, plug: value }))
            }
            options={[
              { value: "", label: "Semua plug" },
              ...(isDosen
                ? [{ value: "__semua__", label: "Lintas plug (semua plug)" }]
                : []),
              ...plugsTersedia.map((jadwal) => ({
                value: jadwal.plug,
                label: jadwal.plug,
              })),
            ]}
          />
          <Select
            label="Status"
            value={filter.status}
            onValueChange={(value) =>
              setFilter((current) => ({ ...current, status: value }))
            }
            options={[
              { value: "", label: "Semua status" },
              ...Object.entries(LABEL_STATUS_TUGAS).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
          <div className="flex items-end">
            <Button
              variant="outlined"
              size="sm"
              onClick={() => setFilter(FILTER_AWAL)}
              disabled={!adaFilter}
              className="w-full"
            >
              Reset Filter
            </Button>
          </div>
        </div>
        {adaFilter && (
          <p className="text-xs text-(--md-sys-color-on-surface-variant)">
            Menampilkan {filteredList.length} dari {tugasList.length} tugas.
          </p>
        )}
      </Card>

      {isLoading ? (
        <p className="text-sm text-(--md-sys-color-on-surface-variant)">
          Memuat...
        </p>
      ) : loadError ? (
        <Card
          variant="outlined"
          className="flex flex-col items-center gap-3 border-dashed py-12 text-center"
        >
          <p className="text-sm text-red-500">{loadError}</p>
          <Button
            variant="outlined"
            size="sm"
            onClick={() => {
              setIsLoading(true);
              setLoadError(null);
              setReloadKey((value) => value + 1);
            }}
          >
            Coba Lagi
          </Button>
        </Card>
      ) : tugasList.length === 0 ? (
        <Card
          variant="outlined"
          className="flex flex-col items-center gap-3 border-dashed py-12 text-center"
        >
          <p className="text-sm text-(--md-sys-color-on-surface-variant)">
            Belum ada tugas untuk praktikum ini.
          </p>
          <Button
            variant="outlined"
            size="sm"
            onClick={bukaTambah}
            disabled={!bisaBuat}
          >
            + Buat Tugas Pertama
          </Button>
        </Card>
      ) : filteredList.length === 0 ? (
        <Card
          variant="outlined"
          className="flex flex-col items-center gap-3 border-dashed py-12 text-center"
        >
          <p className="text-sm text-(--md-sys-color-on-surface-variant)">
            Tidak ada tugas yang cocok dengan filter.
          </p>
          <Button
            variant="outlined"
            size="sm"
            onClick={() => setFilter(FILTER_AWAL)}
          >
            Reset Filter
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredList.map((tugas) => {
            const nomorPertemuan =
              tugas.pertemuan?.nomor ??
              pertemuanList.find((item) => item.id === tugas.pertemuan_id)
                ?.nomor;
            const bobot = totalBobotTugas(tugas.parameter);
            const bisaKelola = bolehKelola(tugas);
            const alasanTerkunci =
              "Tugas semua plug atau di luar plug ampuan hanya dapat dikelola dosen";

            return (
              <Card
                key={tugas.id}
                variant="outlined"
                className="flex h-full flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelected(tugas)}
                    disabled={!bisaKelola}
                    title={bisaKelola ? undefined : alasanTerkunci}
                    className="break-words text-left font-semibold text-(--md-sys-color-on-surface) hover:text-(--md-sys-color-primary) hover:underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-60"
                  >
                    {tugas.nama}
                  </button>
                  <Badge tone={STATUS_TONE[tugas.status]}>
                    {LABEL_STATUS_TUGAS[tugas.status]}
                  </Badge>
                </div>

                {tugas.deskripsi && (
                  <p className="line-clamp-2 text-xs text-(--md-sys-color-on-surface-variant)">
                    {tugas.deskripsi}
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5">
                  <Badge tone={JENIS_TONE[tugas.jenis]}>
                    {LABEL_JENIS_TUGAS[tugas.jenis]}
                  </Badge>
                  <Badge tone="neutral">
                    {LABEL_CAKUPAN_TUGAS[tugas.cakupan]}
                  </Badge>
                  <Badge tone={MODE_TONE[tugas.mode_penilaian]}>
                    {LABEL_MODE_PENILAIAN[tugas.mode_penilaian]}
                  </Badge>
                  <Badge tone="neutral">
                    {tugas.plug ? `Plug ${tugas.plug}` : "Semua plug"}
                  </Badge>
                  {nomorPertemuan !== undefined && (
                    <Badge tone="neutral">Pertemuan {nomorPertemuan}</Badge>
                  )}
                  {tugas.tanggal && (
                    <Badge tone="neutral">{formatTanggal(tugas.tanggal)}</Badge>
                  )}
                </div>

                <div className="text-xs text-(--md-sys-color-on-surface-variant)">
                  {tugas.mode_penilaian === "nilai" ? (
                    <>
                      <p>
                        {tugas.parameter.length} parameter &middot; total bobot{" "}
                        {bobot}%
                      </p>
                      {tugas.parameter.length > 0 && bobot !== 100 && (
                        <p className="mt-1 text-amber-600 dark:text-amber-400">
                          Bobot belum 100%.
                        </p>
                      )}
                    </>
                  ) : (
                    <p>Penilaian persetujuan tanpa nilai angka.</p>
                  )}
                </div>

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-(--md-sys-color-outline-variant) pt-2">
                  <Button
                    variant="outlined"
                    size="sm"
                    onClick={() => setSelected(tugas)}
                    disabled={!bisaKelola}
                    title={bisaKelola ? undefined : alasanTerkunci}
                  >
                    Nilai
                  </Button>
                  <div className="flex gap-1">
                    <ActionIconButton
                      symbol="✎"
                      label={`Edit ${tugas.nama}`}
                      onClick={() => bukaEdit(tugas)}
                      disabled={!bisaKelola}
                      title={bisaKelola ? undefined : alasanTerkunci}
                    />
                    <ActionIconButton
                      symbol="🗑"
                      label={`Hapus ${tugas.nama}`}
                      tone="danger"
                      onClick={() => void handleDelete(tugas)}
                      disabled={!bisaKelola}
                      title={bisaKelola ? undefined : alasanTerkunci}
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {dialogOpen && (
        <TugasFormDialog
          tugas={editing}
          pertemuanList={pertemuanList}
          plugOptions={plugOptions}
          plugAmpuOptions={plugAmpuOptions}
          isDosen={isDosen}
          error={formError}
          onClose={tutupDialog}
          onSubmit={(payload) => void handleSubmit(payload)}
        />
      )}
    </div>
  );
}
