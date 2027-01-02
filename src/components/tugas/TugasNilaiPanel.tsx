import { useEffect, useMemo, useRef, useState } from "react";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Buttons";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Dialog } from "@/components/ui/Dialog";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { MobileCard, MobileCardList } from "@/components/ui/MobileCardList";
import {
  ApiError,
  tugasService,
  type ApiTugas,
  type NilaiTugasRow,
  type PerubahanNilaiTugas,
} from "@/services";
import { getFormErrorMessages } from "@/utils/errors";
import { formatTanggal } from "@/utils/format-date";
import {
  LABEL_CAKUPAN_TUGAS,
  LABEL_JENIS_TUGAS,
  LABEL_MODE_PENILAIAN,
  LABEL_STATUS_PERSETUJUAN,
  LABEL_STATUS_TUGAS,
  totalBobotTugas,
  type CakupanTugas,
  type StatusPersetujuan,
} from "@/utils/tugas";

interface EntitasNilai {
  key: string;
  label: string;
  sublabel: string;
  anggota: NilaiTugasRow[];
}

interface DraftNilai {
  nilai: Record<string, Record<string, string>>;
  status: Record<string, StatusPersetujuan | "">;
  catatan: Record<string, string>;
}

type StatusSimpan = "idle" | "saving" | "saved" | "error";

const STATUS_TUGAS_TONE: Record<ApiTugas["status"], BadgeTone> = {
  draft: "neutral",
  aktif: "success",
  selesai: "info",
};

const DRAFT_KOSONG: DraftNilai = { nilai: {}, status: {}, catatan: {} };
const SEMUA_PLUG = "__semua__";

function bangunEntitas(
  rows: NilaiTugasRow[],
  cakupan: CakupanTugas,
): EntitasNilai[] {
  const urut = [...rows].sort((a, b) => Number(a.nim) - Number(b.nim));

  if (cakupan === "individu") {
    return urut.map((row) => ({
      key: `m:${row.mahasiswa_id}`,
      label: row.nama,
      sublabel: `NIM ${row.nim}${
        row.kelompok ? ` · Kelompok ${row.kelompok}` : ""
      }`,
      anggota: [row],
    }));
  }

  const grup = new Map<string, NilaiTugasRow[]>();

  for (const row of urut) {
    const namaKelompok = row.kelompok?.trim();
    const key = namaKelompok
      ? `k:${row.plug ?? ""}:${namaKelompok}`
      : `m:${row.mahasiswa_id}`;
    const anggota = grup.get(key) ?? [];
    anggota.push(row);
    grup.set(key, anggota);
  }

  return Array.from(grup.entries())
    .map(([key, anggota]) => {
      if (key.startsWith("k:")) {
        const [, plug, ...sisa] = key.split(":");
        const namaKelompok = sisa.join(":");
        return {
          key,
          label: `Kelompok ${namaKelompok}`,
          sublabel: `${plug ? `Plug ${plug} · ` : ""}${anggota.length} anggota: ${anggota
            .map((item) => item.nama)
            .join(", ")}`,
          anggota,
        };
      }

      const row = anggota[0];
      return {
        key,
        label: row.nama,
        sublabel: `NIM ${row.nim} · Belum ada kelompok`,
        anggota,
      };
    })
    .sort((a, b) => {
      const aKelompok = a.key.startsWith("k:");
      const bKelompok = b.key.startsWith("k:");

      if (aKelompok && bKelompok) {
        const bandingNama = a.label.localeCompare(b.label, "id", {
          numeric: true,
        });
        if (bandingNama !== 0) return bandingNama;
        return a.key.localeCompare(b.key, "id", { numeric: true });
      }
      if (aKelompok !== bKelompok) return aKelompok ? -1 : 1;

      return a.label.localeCompare(b.label, "id", { numeric: true });
    });
}

function bangunDraft(
  rows: NilaiTugasRow[],
  cakupan: CakupanTugas,
  parameter: ApiTugas["parameter"],
): DraftNilai {
  const entitas = bangunEntitas(rows, cakupan);
  const draft: DraftNilai = { nilai: {}, status: {}, catatan: {} };

  for (const item of entitas) {
    const acuan = item.anggota[0];
    const nilai: Record<string, string> = {};

    for (const param of parameter) {
      const mentah = acuan?.nilai?.[param.nama];
      nilai[param.nama] =
        mentah === null || mentah === undefined ? "" : String(mentah);
    }

    draft.nilai[item.key] = nilai;

    if (acuan?.status === "approved" || acuan?.status === "rejected") {
      draft.status[item.key] = acuan.status;
    } else {
      draft.status[item.key] = "";
    }

    draft.catatan[item.key] = acuan?.catatan ?? "";
  }

  return draft;
}

function formatSkor(value: number | null): string {
  if (value === null) return "-";
  return String(Number(value.toFixed(2)));
}

interface KontribusiItem {
  mahasiswa_id: number;
  nama: string;
  bobot: string;
  total: number | null;
}

function KontribusiDialog({
  entity,
  onClose,
  onSubmit,
}: {
  entity: EntitasNilai;
  onClose: () => void;
  onSubmit: (items: Array<{ mahasiswa_id: number; bobot: number }>) => Promise<void>;
}) {
  const [items, setItems] = useState<KontribusiItem[]>(() =>
    entity.anggota.map((anggota) => ({
      mahasiswa_id: anggota.mahasiswa_id,
      nama: anggota.nama,
      bobot: String(anggota.bobot_kontribusi ?? 100),
      total: anggota.total,
    })),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const simpan = async () => {
    setError(null);
    const parsed: Array<{ mahasiswa_id: number; bobot: number }> = [];

    for (const item of items) {
      const raw = item.bobot.trim().replace(",", ".");
      if (raw === "") {
        setError(`Bobot kontribusi ${item.nama} wajib diisi.`);
        return;
      }

      const angka = Number(raw);
      if (!Number.isFinite(angka) || angka < 0 || angka > 100) {
        setError(`Bobot kontribusi ${item.nama} harus 0-100.`);
        return;
      }

      parsed.push({ mahasiswa_id: item.mahasiswa_id, bobot: angka });
    }

    setIsSaving(true);
    try {
      await onSubmit(parsed);
      onClose();
    } catch (err) {
      const messages = getFormErrorMessages(err);
      setError(
        messages.length > 0
          ? messages.join(" ")
          : "Gagal menyimpan bobot kontribusi.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      isOpen
      onClose={onClose}
      title={`Bobot Kontribusi — ${entity.label}`}
      className="sm:max-w-lg"
    >
      <div className="space-y-4">
        <p className="text-xs text-(--md-sys-color-on-surface-variant)">
          Nilai akhir tiap anggota = nilai kelompok × bobot kontribusi / 100.
          Default 100 berarti sama dengan nilai kelompok.
        </p>
        <div className="space-y-2">
          {items.map((item, index) => (
            <div
              key={item.mahasiswa_id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline-variant) p-2"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-(--md-sys-color-on-surface)">
                  {item.nama}
                </p>
                <p className="text-[11px] text-(--md-sys-color-on-surface-variant)">
                  Nilai akhir saat ini: {formatSkor(item.total)}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  inputMode="decimal"
                  value={item.bobot}
                  onChange={(event) =>
                    setItems((current) =>
                      current.map((row, i) =>
                        i === index
                          ? { ...row, bobot: event.target.value }
                          : row,
                      ),
                    )
                  }
                  aria-label={`Bobot kontribusi ${item.nama}`}
                  containerClassName="w-24"
                />
                <span className="text-xs text-(--md-sys-color-on-surface-variant)">
                  %
                </span>
              </div>
            </div>
          ))}
        </div>
        {error && <p className="text-xs text-red-500">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="text" onClick={onClose} disabled={isSaving}>
            Batal
          </Button>
          <Button
            variant="filled"
            onClick={() => void simpan()}
            disabled={isSaving}
          >
            {isSaving ? "Menyimpan..." : "Simpan"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

interface TugasNilaiPanelProps {
  slug: string;
  tugas: ApiTugas;
  /** Plug yang tersedia untuk dipilih (sudah difilter sesuai hak akses). */
  plugTersedia: string[];
  onBack: () => void;
  onChanged?: () => void;
}

export function TugasNilaiPanel({
  slug,
  tugas,
  plugTersedia,
  onBack,
  onChanged,
}: TugasNilaiPanelProps) {
  const { isDosen } = useAdminAuth();
  const [plugTerpilih, setPlugTerpilih] = useState<string>(() => {
    if (tugas.plug !== null) return tugas.plug;
    return isDosen ? SEMUA_PLUG : (plugTersedia[0] ?? "");
  });
  const [rows, setRows] = useState<NilaiTugasRow[]>([]);
  const [draft, setDraft] = useState<DraftNilai>(DRAFT_KOSONG);
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (tugas.plug !== null) return true;
    return isDosen ? true : (plugTersedia[0] ?? "") !== "";
  });
  const [kontribusiTarget, setKontribusiTarget] = useState<EntitasNilai | null>(
    null,
  );
  const [saveStatus, setSaveStatus] = useState<StatusSimpan>("idle");
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loadVersion, setLoadVersion] = useState(0);

  const rowsRef = useRef<NilaiTugasRow[]>([]);
  const entitasRef = useRef<EntitasNilai[]>([]);
  const draftRef = useRef<DraftNilai>(DRAFT_KOSONG);
  const pendingRef = useRef<Map<string, Set<string>>>(new Map());
  const saveTimerRef = useRef<number | null>(null);
  const savingRef = useRef(false);
  const inFlightRef = useRef<Promise<void> | null>(null);

  const modeNilai = tugas.mode_penilaian === "nilai";
  const bobotTotal = totalBobotTugas(tugas.parameter);
  const plugUntukApi =
    tugas.plug !== null || plugTerpilih === SEMUA_PLUG ? null : plugTerpilih;
  const pakaiKontribusi =
    tugas.cakupan === "kelompok" && modeNilai && tugas.pakai_bobot_kontribusi;

  useEffect(() => {
    if (!slug || plugTerpilih === "") return;

    let cancelled = false;

    tugasService
      .nilai(slug, tugas.id, plugUntukApi)
      .then((data) => {
        if (cancelled) return;
        pendingRef.current.clear();
        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        rowsRef.current = data;
        setRows(data);
        entitasRef.current = bangunEntitas(data, tugas.cakupan);
        const draftBaru = bangunDraft(data, tugas.cakupan, tugas.parameter);
        draftRef.current = draftBaru;
        setDraft(draftBaru);
        setSaveStatus("idle");
      })
      .catch((err) => {
        if (cancelled) return;
        rowsRef.current = [];
        setRows([]);
        entitasRef.current = [];
        draftRef.current = DRAFT_KOSONG;
        setDraft(DRAFT_KOSONG);
        setError(
          err instanceof ApiError
            ? err.message
            : "Gagal memuat daftar nilai tugas.",
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    slug,
    tugas.id,
    tugas.plug,
    tugas.cakupan,
    tugas.parameter,
    plugUntukApi,
    plugTerpilih,
    loadVersion,
  ]);

  useEffect(() => {
    const bersihkan = () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
    window.addEventListener("beforeunload", bersihkan);
    return () => window.removeEventListener("beforeunload", bersihkan);
  }, []);

  useEffect(() => {
    const segarkan = () => {
      if (
        pendingRef.current.size === 0 &&
        !savingRef.current &&
        !document.hidden
      ) {
        setLoadVersion((value) => value + 1);
      }
    };

    window.addEventListener("focus", segarkan);
    return () => window.removeEventListener("focus", segarkan);
  }, []);

  const entitas = useMemo(
    () => bangunEntitas(rows, tugas.cakupan),
    [rows, tugas.cakupan],
  );

  const entitasTampil = useMemo(() => {
    const kata = search.trim().toLowerCase();
    if (kata === "") return entitas;

    return entitas.filter((item) =>
      `${item.label} ${item.sublabel}`.toLowerCase().includes(kata),
    );
  }, [entitas, search]);

  const aturDraft = (next: DraftNilai) => {
    draftRef.current = next;
    setDraft(next);
  };

  const jadwalkanSimpan = () => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void flushSave();
    }, 450);
  };

  const tandaiPending = (key: string, field: string) => {
    const fields = pendingRef.current.get(key) ?? new Set<string>();
    fields.add(field);
    pendingRef.current.set(key, fields);
    setSaveStatus("saving");
    setError(null);
    jadwalkanSimpan();
  };

  const ubahNilai = (key: string, namaParameter: string, value: string) => {
    aturDraft({
      ...draftRef.current,
      nilai: {
        ...draftRef.current.nilai,
        [key]: {
          ...(draftRef.current.nilai[key] ?? {}),
          [namaParameter]: value,
        },
      },
    });
    tandaiPending(key, namaParameter);
  };

  const ubahStatus = (key: string, status: StatusPersetujuan) => {
    aturDraft({
      ...draftRef.current,
      status: {
        ...draftRef.current.status,
        [key]: draftRef.current.status[key] === status ? "" : status,
      },
    });
    tandaiPending(key, "status");
  };

  const ubahCatatan = (key: string, value: string) => {
    aturDraft({
      ...draftRef.current,
      catatan: { ...draftRef.current.catatan, [key]: value },
    });
    tandaiPending(key, "catatan");
  };

  const flushSave = async (): Promise<void> => {
    if (!slug) return;

    if (savingRef.current) {
      if (inFlightRef.current) await inFlightRef.current;
      if (pendingRef.current.size === 0) return;
    }

    if (pendingRef.current.size === 0) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const entries = Array.from(pendingRef.current.entries());
    pendingRef.current.clear();

    const entitasMap = new Map(
      bangunEntitas(rowsRef.current, tugas.cakupan).map((item) => [
        item.key,
        item,
      ]),
    );
    const barisMap = new Map(
      rowsRef.current.map((item) => [item.mahasiswa_id, item]),
    );

    const items: PerubahanNilaiTugas[] = [];
    let pesanInvalid: string | null = null;

    for (const [key, fields] of entries) {
      const item = entitasMap.get(key);
      if (!item) continue;

      const revisiItem = (mahasiswaId: number) =>
        barisMap.get(mahasiswaId)?.revisi ?? 0;

      if (modeNilai) {
        const patch: Record<string, number | null> = {};

        for (const nama of fields) {
          const raw = (draftRef.current.nilai[key]?.[nama] ?? "")
            .trim()
            .replace(",", ".");

          if (raw === "") {
            patch[nama] = null;
            continue;
          }

          const angka = Number(raw);
          if (!Number.isFinite(angka) || angka < 0 || angka > 100) {
            pesanInvalid = `Nilai "${nama}" untuk ${item.label} harus berupa angka 0-100.`;
            continue;
          }

          patch[nama] = angka;
        }

        if (Object.keys(patch).length === 0) continue;

        for (const anggota of item.anggota) {
          items.push({
            mahasiswa_id: anggota.mahasiswa_id,
            nilai: patch,
            revisi: revisiItem(anggota.mahasiswa_id),
          });
        }
      } else {
        if (!fields.has("status") && !fields.has("catatan")) continue;

        const status = fields.has("status")
          ? draftRef.current.status[key] || null
          : undefined;
        let catatan: string | null | undefined;

        if (fields.has("catatan")) {
          const isi = (draftRef.current.catatan[key] ?? "").trim();
          catatan = isi === "" ? null : isi;
        }

        for (const anggota of item.anggota) {
          items.push({
            mahasiswa_id: anggota.mahasiswa_id,
            ...(status !== undefined ? { status } : {}),
            ...(catatan !== undefined ? { catatan } : {}),
            revisi: revisiItem(anggota.mahasiswa_id),
          });
        }
      }
    }

    if (pesanInvalid) setError(pesanInvalid);

    if (items.length === 0) {
      if (pesanInvalid) setSaveStatus("error");
      else setSaveStatus("saved");
      return;
    }

    savingRef.current = true;
    setSaveStatus("saving");
    if (!pesanInvalid) setError(null);
    let gagal = false;

    const proses = (async () => {
      try {
        const data = await tugasService.simpanNilai(
          slug,
          tugas.id,
          items,
          plugUntukApi,
        );

        rowsRef.current = data;
        setRows(data);
        entitasRef.current = bangunEntitas(data, tugas.cakupan);
        setSaveStatus(pesanInvalid ? "error" : "saved");
        onChanged?.();
      } catch (err) {
        gagal = true;

        if (err instanceof ApiError && err.status === 409) {
          pendingRef.current.clear();
          if (saveTimerRef.current) {
            window.clearTimeout(saveTimerRef.current);
            saveTimerRef.current = null;
          }
          setError(
            "Nilai tugas sudah diubah pengguna lain. Data terbaru dimuat, silakan periksa kembali.",
          );
          setSaveStatus("error");
          setIsLoading(true);
          setLoadVersion((value) => value + 1);
        } else {
          for (const [key, fields] of entries) {
            const existing = pendingRef.current.get(key) ?? new Set<string>();
            for (const field of fields) existing.add(field);
            pendingRef.current.set(key, existing);
          }
          const messages = getFormErrorMessages(err);
          setError(
            messages.length > 0
              ? messages.join(" ")
              : "Gagal menyimpan penilaian. Klik Coba Lagi untuk mengirim ulang.",
          );
          setSaveStatus("error");
        }
      } finally {
        savingRef.current = false;
        inFlightRef.current = null;
        if (!gagal && pendingRef.current.size > 0) {
          jadwalkanSimpan();
        }
      }
    })();

    inFlightRef.current = proses;
    await proses;
  };

  const selesaikanSebelumKeluar = async (): Promise<boolean> => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (savingRef.current && inFlightRef.current) {
      await inFlightRef.current;
    }
    if (pendingRef.current.size > 0) {
      await flushSave();
    }
    if (pendingRef.current.size > 0) {
      setError(
        "Masih ada perubahan yang belum tersimpan. Periksa nilai lalu klik Coba Lagi.",
      );
      setSaveStatus("error");
      return false;
    }
    return true;
  };

  const gantiPlug = async (value: string) => {
    if (value === plugTerpilih) return;
    const aman = await selesaikanSebelumKeluar();
    if (!aman) return;

    rowsRef.current = [];
    setRows([]);
    entitasRef.current = [];
    draftRef.current = DRAFT_KOSONG;
    setDraft(DRAFT_KOSONG);
    setIsLoading(true);
    setError(null);
    setSaveStatus("idle");
    setSearch("");
    setPlugTerpilih(value);
  };

  const simpanKontribusi = async (
    items: Array<{ mahasiswa_id: number; bobot: number }>,
  ) => {
    const data = await tugasService.simpanKontribusi(
      slug,
      tugas.id,
      items,
      plugUntukApi,
    );
    rowsRef.current = data;
    setRows(data);
    entitasRef.current = bangunEntitas(data, tugas.cakupan);
  };

  const handleBack = async () => {
    const aman = await selesaikanSebelumKeluar();
    if (aman) onBack();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <Button
          variant="outlined"
          size="sm"
          onClick={() => void handleBack()}
          className="w-full sm:w-auto"
        >
          ← Kembali ke Daftar Tugas
        </Button>
        <div className="flex min-h-11 items-center justify-center gap-2 sm:min-h-0 sm:justify-end">
          {saveStatus === "saving" && (
            <span className="text-xs text-(--md-sys-color-on-surface-variant)">
              Menyimpan...
            </span>
          )}
          {saveStatus === "saved" && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Tersimpan otomatis
            </span>
          )}
          {saveStatus === "error" && (
            <Button
              variant="outlined"
              size="sm"
              onClick={() => void flushSave()}
            >
              Coba Lagi
            </Button>
          )}
        </div>
      </div>

      <Card variant="outlined" className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="break-words text-lg font-bold text-(--md-sys-color-on-surface)">
              {tugas.nama}
            </h2>
            {tugas.deskripsi && (
              <p className="mt-1 whitespace-pre-line text-sm text-(--md-sys-color-on-surface-variant)">
                {tugas.deskripsi}
              </p>
            )}
          </div>
          <Badge tone={STATUS_TUGAS_TONE[tugas.status]}>
            {LABEL_STATUS_TUGAS[tugas.status]}
          </Badge>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Badge tone="info">{LABEL_JENIS_TUGAS[tugas.jenis]}</Badge>
          <Badge tone="neutral">{LABEL_CAKUPAN_TUGAS[tugas.cakupan]}</Badge>
          <Badge tone="neutral">{LABEL_MODE_PENILAIAN[tugas.mode_penilaian]}</Badge>
          <Badge tone="neutral">
            {tugas.plug ? `Plug ${tugas.plug}` : "Semua plug"}
          </Badge>
          {tugas.pertemuan && (
            <Badge tone="neutral">Pertemuan {tugas.pertemuan.nomor}</Badge>
          )}
          {tugas.tanggal && (
            <Badge tone="neutral">{formatTanggal(tugas.tanggal)}</Badge>
          )}
        </div>

        {modeNilai ? (
          <p className="text-xs text-(--md-sys-color-on-surface-variant)">
            {tugas.parameter.length} parameter · total bobot {bobotTotal}%
            {bobotTotal !== 100 && (
              <span className="ml-1 font-semibold text-amber-600 dark:text-amber-400">
                (belum 100%)
              </span>
            )}
          </p>
        ) : (
          <p className="text-xs text-(--md-sys-color-on-surface-variant)">
            Mode persetujuan: tandai Disetujui atau Ditolak dan tambahkan
            catatan bila perlu. Tidak ada nilai angka.
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {tugas.plug === null ? (
            <Select
              label="Pilih Plug"
              value={plugTerpilih}
              onValueChange={(value) => void gantiPlug(value)}
              options={
                isDosen
                  ? [
                      { value: SEMUA_PLUG, label: "Semua plug" },
                      ...plugTersedia.map((plug) => ({
                        value: plug,
                        label: plug,
                      })),
                    ]
                  : plugTersedia.map((plug) => ({
                      value: plug,
                      label: plug,
                    }))
              }
              disabled={plugTersedia.length === 0}
            />
          ) : (
            <div className="text-xs text-(--md-sys-color-on-surface-variant)">
              Plug tugas:{" "}
              <span className="font-semibold text-(--md-sys-color-on-surface)">
                {tugas.plug}
              </span>
            </div>
          )}

          <Input
            label="Cari mahasiswa / kelompok"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            title="Nama atau NIM..."
            disabled={rows.length === 0}
          />
        </div>

        {error && <p className="text-xs text-red-500">{error}</p>}
      </Card>

      {plugTerpilih === "" ? (
        <Card
          variant="outlined"
          className="border-dashed py-10 text-center text-sm text-(--md-sys-color-on-surface-variant)"
        >
          Belum ada plug yang dapat dinilai untuk tugas ini.
        </Card>
      ) : isLoading ? (
        <p className="text-sm text-(--md-sys-color-on-surface-variant)">
          Memuat daftar mahasiswa...
        </p>
      ) : rows.length === 0 ? (
        <Card
          variant="outlined"
          className="border-dashed py-10 text-center text-sm text-(--md-sys-color-on-surface-variant)"
        >
          {plugTerpilih === SEMUA_PLUG
            ? "Belum ada mahasiswa terdaftar pada praktikum ini."
            : `Belum ada mahasiswa terdaftar pada plug ${plugTerpilih}.`}
        </Card>
      ) : entitasTampil.length === 0 ? (
        <Card
          variant="outlined"
          className="border-dashed py-10 text-center text-sm text-(--md-sys-color-on-surface-variant)"
        >
          Tidak ada mahasiswa atau kelompok yang cocok dengan pencarian.
        </Card>
      ) : modeNilai ? (
        <>
          <Card
            variant="outlined"
            className="hidden overflow-x-auto p-0 md:block"
          >
            <table className="w-full text-left text-sm">
              <thead className="border-b border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-low) text-xs uppercase text-(--md-sys-color-on-surface-variant)">
                <tr>
                  <th className="px-4 py-3 text-left">
                    {tugas.cakupan === "kelompok"
                      ? "Kelompok"
                      : "Mahasiswa"}
                  </th>
                  {tugas.parameter.map((param) => (
                    <th
                      key={param.nama}
                      className="px-3 py-3 text-center whitespace-nowrap"
                    >
                      {param.nama}
                      <span className="block text-[10px] font-normal normal-case">
                        Bobot {param.bobot}%
                      </span>
                    </th>
                  ))}
                  <th className="px-4 py-3 text-center">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-(--md-sys-color-outline-variant)">
                {entitasTampil.map((item) => {
                  const total =
                    tugas.cakupan === "kelompok"
                      ? (item.anggota[0]?.total_kelompok ??
                        item.anggota[0]?.total ??
                        null)
                      : (item.anggota[0]?.total ?? null);

                  return (
                    <tr
                      key={item.key}
                      className="hover:bg-(--md-sys-color-surface-container-high)"
                    >
                      <td className="px-4 py-3">
                        <span className="block font-medium text-(--md-sys-color-on-surface)">
                          {item.label}
                        </span>
                        <span className="block text-xs text-(--md-sys-color-on-surface-variant)">
                          {item.sublabel}
                        </span>
                        {pakaiKontribusi && (
                          <button
                            type="button"
                            onClick={() => setKontribusiTarget(item)}
                            className="mt-1 inline-flex items-center rounded-full border border-(--md-sys-color-outline-variant) px-2 py-0.5 text-[10px] font-semibold text-(--md-sys-color-primary) hover:bg-(--md-sys-color-surface-container-high)"
                          >
                            Bobot Kontribusi
                          </button>
                        )}
                      </td>
                      {tugas.parameter.map((param) => (
                        <td
                          key={param.nama}
                          className="px-2 py-2 text-center"
                        >
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="any"
                            inputMode="decimal"
                            aria-label={`Nilai ${param.nama} untuk ${item.label}`}
                            value={draft.nilai[item.key]?.[param.nama] ?? ""}
                            onChange={(event) =>
                              ubahNilai(
                                item.key,
                                param.nama,
                                event.target.value,
                              )
                            }
                            className="w-20 rounded-(--md-sys-shape-corner-small) border border-(--md-sys-color-outline) bg-(--md-sys-color-surface) px-2 py-1.5 text-center text-sm text-(--md-sys-color-on-surface) focus:border-(--md-sys-color-primary) focus:outline-none focus:ring-1 focus:ring-(--md-sys-color-primary)"
                          />
                        </td>
                      ))}
                      <td className="px-4 py-3 text-center font-semibold text-(--md-sys-color-on-surface)">
                        {formatSkor(total)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          <MobileCardList>
            {entitasTampil.map((item) => {
              const total =
                tugas.cakupan === "kelompok"
                  ? (item.anggota[0]?.total_kelompok ??
                    item.anggota[0]?.total ??
                    null)
                  : (item.anggota[0]?.total ?? null);

              return (
                <MobileCard key={item.key} className="space-y-3">
                  <div>
                    <p className="font-semibold text-(--md-sys-color-on-surface)">
                      {item.label}
                    </p>
                    <p className="text-xs text-(--md-sys-color-on-surface-variant)">
                      {item.sublabel}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-(--md-sys-color-on-surface)">
                      Total: {formatSkor(total)}
                    </p>
                    {pakaiKontribusi && (
                      <button
                        type="button"
                        onClick={() => setKontribusiTarget(item)}
                        className="mt-1 inline-flex items-center rounded-full border border-(--md-sys-color-outline-variant) px-2 py-0.5 text-[10px] font-semibold text-(--md-sys-color-primary) hover:bg-(--md-sys-color-surface-container-high)"
                      >
                        Bobot Kontribusi
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {tugas.parameter.map((param) => (
                      <Input
                        key={param.nama}
                        label={`${param.nama} (${param.bobot}%)`}
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        inputMode="decimal"
                        value={draft.nilai[item.key]?.[param.nama] ?? ""}
                        onChange={(event) =>
                          ubahNilai(item.key, param.nama, event.target.value)
                        }
                      />
                    ))}
                  </div>
                </MobileCard>
              );
            })}
          </MobileCardList>
        </>
      ) : (
        <>
          <Card
            variant="outlined"
            className="hidden overflow-x-auto p-0 md:block"
          >
            <table className="w-full text-left text-sm">
              <thead className="border-b border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-low) text-xs uppercase text-(--md-sys-color-on-surface-variant)">
                <tr>
                  <th className="px-4 py-3 text-left">
                    {tugas.cakupan === "kelompok"
                      ? "Kelompok"
                      : "Mahasiswa"}
                  </th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">Aksi</th>
                  <th className="px-4 py-3 text-left">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-(--md-sys-color-outline-variant)">
                {entitasTampil.map((item) => {
                  const status = draft.status[item.key] || "";
                  const catatan = draft.catatan[item.key] ?? "";

                  return (
                    <tr
                      key={item.key}
                      className="hover:bg-(--md-sys-color-surface-container-high)"
                    >
                      <td className="px-4 py-3">
                        <span className="block font-medium text-(--md-sys-color-on-surface)">
                          {item.label}
                        </span>
                        <span className="block text-xs text-(--md-sys-color-on-surface-variant)">
                          {item.sublabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {status === "" ? (
                          <Badge tone="neutral">Belum</Badge>
                        ) : (
                          <Badge
                            tone={status === "approved" ? "success" : "danger"}
                          >
                            {LABEL_STATUS_PERSETUJUAN[status]}
                          </Badge>
                        )}
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex justify-center gap-1.5">
                          <Button
                            variant={
                              status === "approved" ? "filled" : "outlined"
                            }
                            size="sm"
                            onClick={() => ubahStatus(item.key, "approved")}
                          >
                            Setujui
                          </Button>
                          <Button
                            variant={
                              status === "rejected" ? "filled" : "outlined"
                            }
                            size="sm"
                            onClick={() => ubahStatus(item.key, "rejected")}
                          >
                            Tolak
                          </Button>
                        </div>
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="text"
                          aria-label={`Catatan untuk ${item.label}`}
                          value={catatan}
                          onChange={(event) =>
                            ubahCatatan(item.key, event.target.value)
                          }
                          title="Contoh: Perlu perbaikan format"
                          className="w-full rounded-(--md-sys-shape-corner-small) border border-(--md-sys-color-outline) bg-(--md-sys-color-surface) px-2 py-1.5 text-sm text-(--md-sys-color-on-surface) focus:border-(--md-sys-color-primary) focus:outline-none focus:ring-1 focus:ring-(--md-sys-color-primary)"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          <MobileCardList>
            {entitasTampil.map((item) => {
              const status = draft.status[item.key] || "";
              const catatan = draft.catatan[item.key] ?? "";

              return (
                <MobileCard key={item.key} className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-(--md-sys-color-on-surface)">
                        {item.label}
                      </p>
                      <p className="text-xs text-(--md-sys-color-on-surface-variant)">
                        {item.sublabel}
                      </p>
                    </div>
                    {status === "" ? (
                      <Badge tone="neutral">Belum</Badge>
                    ) : (
                      <Badge
                        tone={status === "approved" ? "success" : "danger"}
                      >
                        {LABEL_STATUS_PERSETUJUAN[status]}
                      </Badge>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant={status === "approved" ? "filled" : "outlined"}
                      size="sm"
                      onClick={() => ubahStatus(item.key, "approved")}
                      className="flex-1"
                    >
                      Setujui
                    </Button>
                    <Button
                      variant={status === "rejected" ? "filled" : "outlined"}
                      size="sm"
                      onClick={() => ubahStatus(item.key, "rejected")}
                      className="flex-1"
                    >
                      Tolak
                    </Button>
                  </div>
                  <Input
                    label="Catatan (opsional)"
                    value={catatan}
                    onChange={(event) =>
                      ubahCatatan(item.key, event.target.value)
                    }
                  />
                </MobileCard>
              );
            })}
          </MobileCardList>
        </>
      )}

      {kontribusiTarget && (
        <KontribusiDialog
          entity={kontribusiTarget}
          onClose={() => setKontribusiTarget(null)}
          onSubmit={simpanKontribusi}
        />
      )}
    </div>
  );
}
