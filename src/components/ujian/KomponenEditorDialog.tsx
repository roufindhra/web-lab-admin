import { useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Checkbox } from "@/components/ui/Checkbox";
import { Button } from "@/components/ui/Buttons";
import { ActionIconButton } from "@/components/ui/ActionIconButton";
import {
  LABEL_CAKUPAN,
  LABEL_KATEGORI_RESMI,
  LABEL_KOMPONEN_TIPE,
  TIPE_BERBOBOT,
  formatDurasi,
  keyDariLabel,
  parseDurasi,
  uid,
  type AturanWaktu,
  type CakupanPenilaian,
  type KategoriResmi,
  type KomponenTipe,
  type OpsiKomponen,
  type TipeUjian,
  type UjianKomponen,
} from "@/utils/ujian";

interface KomponenEditorDialogProps {
  komponen?: UjianKomponen | null;
  komponenLain: UjianKomponen[];
  tipeUjian?: TipeUjian;
  onClose: () => void;
  onSubmit: (komponen: UjianKomponen) => void;
}

function saranKategori(tipe: TipeUjian | undefined): KategoriResmi | null {
  if (tipe === "uts") return "ets";
  if (tipe === "uas") return "eas";
  if (tipe === "kuis") return "kuis";
  return null;
}

interface BarisAturan {
  waktu: string;
  nilai: string;
}

interface BarisOpsi {
  label: string;
  nilai: string;
}

const ATURAN_CONTOH: BarisAturan[] = [
  { waktu: "2:00", nilai: "100" },
  { waktu: "2:30", nilai: "85" },
  { waktu: "3:00", nilai: "60" },
  { waktu: "3:30", nilai: "50" },
];

export function KomponenEditorDialog({
  komponen,
  komponenLain,
  tipeUjian,
  onClose,
  onSubmit,
}: KomponenEditorDialogProps) {
  const [label, setLabel] = useState(komponen?.label ?? "");
  const [tipe, setTipe] = useState<KomponenTipe>(komponen?.tipe ?? "angka");
  const [cakupan, setCakupan] = useState<CakupanPenilaian>(
    komponen?.cakupan ?? "individu",
  );
  const [bobot, setBobot] = useState(String(komponen?.bobot ?? 0));
  const [kategoriResmi, setKategoriResmi] = useState<KategoriResmi | null>(
    komponen ? komponen.kategoriResmi : saranKategori(tipeUjian),
  );
  const [opsi, setOpsi] = useState<BarisOpsi[]>(
    (komponen?.opsi ?? []).map((item) => ({
      label: item.label,
      nilai: String(item.nilai),
    })),
  );
  const [labelMin, setLabelMin] = useState(komponen?.labelMin ?? "");
  const [labelMax, setLabelMax] = useState(komponen?.labelMax ?? "");
  const [aturan, setAturan] = useState<BarisAturan[]>(
    (komponen?.aturanWaktu ?? []).map((item) => ({
      waktu: formatDurasi(item.detik),
      nilai: String(item.nilai),
    })),
  );
  const [wajib, setWajib] = useState(komponen?.wajib ?? true);
  const [deskripsi, setDeskripsi] = useState(komponen?.deskripsi ?? "");
  const [error, setError] = useState<string | null>(null);

  const berbobot = TIPE_BERBOBOT.includes(tipe);
  const isAngka = tipe === "angka";
  const isPilihan = tipe === "pilihan";
  const isTimer = tipe === "timer";
  const isRentang = tipe === "rentang";

  const ubahTipe = (value: string) => {
    const berikut = value as KomponenTipe;
    setTipe(berikut);

    if (berikut === "timer" && aturan.length === 0) {
      setAturan(ATURAN_CONTOH.map((item) => ({ ...item })));
    }

    if (berikut === "pilihan" && opsi.length === 0) {
      setOpsi([{ label: "", nilai: "" }]);
    }
  };

  const ubahOpsi = (index: number, patch: Partial<BarisOpsi>) => {
    setOpsi((current) =>
      current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  };

  const tambahOpsi = () => {
    setOpsi((current) => [...current, { label: "", nilai: "" }]);
  };

  const hapusOpsi = (index: number) => {
    setOpsi((current) => current.filter((_, i) => i !== index));
  };

  const ubahAturan = (index: number, patch: Partial<BarisAturan>) => {
    setAturan((current) =>
      current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  };

  const tambahAturan = () => {
    setAturan((current) => [...current, { waktu: "", nilai: "" }]);
  };

  const hapusAturan = (index: number) => {
    setAturan((current) => current.filter((_, i) => i !== index));
  };

  const simpan = () => {
    const labelBersih = label.trim();
    if (labelBersih === "") {
      setError("Nama kolom wajib diisi.");
      return;
    }

    const bobotAngka = Number(bobot);
    if (berbobot && (!Number.isFinite(bobotAngka) || bobotAngka < 0)) {
      setError("Bobot harus berupa angka 0 atau lebih.");
      return;
    }

    const opsiBaru: OpsiKomponen[] = [];

    if (isPilihan) {
      const diisi = opsi.filter(
        (item) => item.label.trim() !== "" || item.nilai.trim() !== "",
      );

      if (diisi.length === 0) {
        setError("Tambahkan minimal satu opsi pilihan.");
        return;
      }

      const labelTerpakai = new Set<string>();

      for (const item of diisi) {
        const labelOpsi = item.label.trim();
        const nilaiOpsi = Number(item.nilai);

        if (labelOpsi === "") {
          setError("Label opsi wajib diisi.");
          return;
        }

        if (!Number.isFinite(nilaiOpsi) || nilaiOpsi < 0 || nilaiOpsi > 100) {
          setError(`Nilai opsi "${labelOpsi}" harus 0–100.`);
          return;
        }

        if (labelTerpakai.has(labelOpsi)) {
          setError(`Label opsi "${labelOpsi}" muncul lebih dari sekali.`);
          return;
        }

        labelTerpakai.add(labelOpsi);
        opsiBaru.push({ label: labelOpsi, nilai: nilaiOpsi });
      }
    }

    let aturanWaktu: AturanWaktu[] = [];

    if (isTimer) {
      const diisi = aturan.filter(
        (item) => item.waktu.trim() !== "" || item.nilai.trim() !== "",
      );

      if (diisi.length === 0) {
        setError("Tambahkan minimal satu aturan waktu.");
        return;
      }

      const detikTerpakai = new Set<number>();

      for (const item of diisi) {
        const detik = parseDurasi(item.waktu);
        if (detik === null) {
          setError(
            `Waktu "${item.waktu || "(kosong)"}" tidak valid. Gunakan format mm:ss.`,
          );
          return;
        }

        const nilai = Number(item.nilai);
        if (!Number.isFinite(nilai) || nilai < 0 || nilai > 100) {
          setError("Nilai aturan harus 0–100.");
          return;
        }

        if (detikTerpakai.has(detik)) {
          setError(`Waktu ${formatDurasi(detik)} muncul lebih dari sekali.`);
          return;
        }

        detikTerpakai.add(detik);
        aturanWaktu.push({ detik, nilai });
      }

      aturanWaktu = aturanWaktu.sort((a, b) => a.detik - b.detik);
    }

    const terpakai = komponenLain.map((item) => item.key);
    const komponenBaru: UjianKomponen = {
      id: komponen?.id ?? uid("komponen"),
      key: komponen?.key ?? keyDariLabel(labelBersih, terpakai),
      label: labelBersih,
      tipe,
      cakupan,
      bobot: berbobot ? bobotAngka : 0,
      min: isAngka || isRentang ? 0 : null,
      max: isAngka || isRentang ? 100 : null,
      opsi: isPilihan ? opsiBaru : [],
      aturanWaktu,
      labelMin: isRentang ? labelMin.trim() : "",
      labelMax: isRentang ? labelMax.trim() : "",
      kategoriResmi,
      wajib,
      deskripsi: deskripsi.trim(),
    };

    onSubmit(komponenBaru);
  };

  return (
    <Dialog
      isOpen
      onClose={onClose}
      title={komponen ? "Edit Kolom Penilaian" : "Tambah Kolom Penilaian"}
    >
      <div className="space-y-4">
        <Input
          label="Nama Kolom"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          title="Mis. Ketepatan Pengukuran"
          autoFocus
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Tipe Kolom"
            value={tipe}
            onValueChange={ubahTipe}
            options={Object.entries(LABEL_KOMPONEN_TIPE).map(
              ([value, item]) => ({
                value,
                label: item,
              }),
            )}
          />
          <Select
            label="Dinilai Per"
            value={cakupan}
            onValueChange={(value) =>
              setCakupan(value as CakupanPenilaian)
            }
            options={Object.entries(LABEL_CAKUPAN).map(([value, item]) => ({
              value,
              label: item,
            }))}
          />
        </div>

        <Select
          label="Kategori Resmi (Ekspor Kampus)"
          value={kategoriResmi ?? ""}
          onValueChange={(value) =>
            setKategoriResmi(
              value === "" ? null : (value as KategoriResmi),
            )
          }
          options={[
            { value: "", label: "Tidak diekspor" },
            ...Object.entries(LABEL_KATEGORI_RESMI).map(([value, label]) => ({
              value,
              label,
            })),
          ]}
        />

        {berbobot && (
          <Input
            label="Bobot (%)"
            type="number"
            min={0}
            max={100}
            value={bobot}
            onChange={(event) => setBobot(event.target.value)}
          />
        )}

        {isAngka && (
          <p className="text-xs text-(--md-sys-color-on-surface-variant)">
            Nilai kolom angka selalu dibatasi 0–100.
          </p>
        )}

        {isRentang && (
          <div className="space-y-2">
            <p className="text-xs text-(--md-sys-color-on-surface-variant)">
              Slider 0–100 dengan satu penanda. Posisi penanda adalah nilainya.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Label Ujung Kiri (Min)"
                value={labelMin}
                onChange={(event) => setLabelMin(event.target.value)}
                title="Mis. Tidak tepat"
              />
              <Input
                label="Label Ujung Kanan (Maks)"
                value={labelMax}
                onChange={(event) => setLabelMax(event.target.value)}
                title="Mis. Tepat"
              />
            </div>
          </div>
        )}

        {isTimer && (
          <div className="space-y-2 rounded-lg border border-(--md-sys-color-outline-variant) p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-(--md-sys-color-on-surface)">
                  Aturan Waktu
                </p>
                <p className="text-[11px] text-(--md-sys-color-on-surface-variant)">
                  Skor diinterpolasi linear antar titik. Contoh: 2:00 = 100,
                  2:30 = 85, 3:00 = 60.
                </p>
              </div>
              <Button variant="outlined" size="sm" onClick={tambahAturan}>
                + Aturan
              </Button>
            </div>

            <div className="hidden gap-2 text-[11px] font-semibold text-(--md-sys-color-on-surface-variant) sm:grid sm:grid-cols-[1fr_1fr_auto]">
              <span>Waktu (mm:ss)</span>
              <span>Nilai (0–100)</span>
              <span />
            </div>

            {aturan.map((item, index) => (
              <div
                key={index}
                className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-center"
              >
                <Input
                  value={item.waktu}
                  onChange={(event) =>
                    ubahAturan(index, { waktu: event.target.value })
                  }
                  title="Contoh: 2:30"
                />
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={item.nilai}
                  onChange={(event) =>
                    ubahAturan(index, { nilai: event.target.value })
                  }
                  title="Contoh: 85"
                />
                <ActionIconButton
                  symbol="×"
                  label={`Hapus aturan ${index + 1}`}
                  tone="danger"
                  onClick={() => hapusAturan(index)}
                />
              </div>
            ))}

            {aturan.length === 0 && (
              <p className="text-xs text-(--md-sys-color-on-surface-variant)">
                Belum ada aturan. Klik “+ Aturan”.
              </p>
            )}
          </div>
        )}

        {isPilihan && (
          <div className="space-y-2 rounded-lg border border-(--md-sys-color-outline-variant) p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-(--md-sys-color-on-surface)">
                  Opsi Pilihan
                </p>
                <p className="text-[11px] text-(--md-sys-color-on-surface-variant)">
                  Setiap opsi punya nilai 0–100 yang ikut dihitung ke nilai
                  akhir.
                </p>
              </div>
              <Button variant="outlined" size="sm" onClick={tambahOpsi}>
                + Opsi
              </Button>
            </div>

            <div className="hidden gap-2 text-[11px] font-semibold text-(--md-sys-color-on-surface-variant) sm:grid sm:grid-cols-[1fr_6rem_auto]">
              <span>Pilihan</span>
              <span>Nilai (0–100)</span>
              <span />
            </div>

            {opsi.map((item, index) => (
              <div
                key={index}
                className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_6rem_auto] sm:items-center"
              >
                <Input
                  value={item.label}
                  onChange={(event) =>
                    ubahOpsi(index, { label: event.target.value })
                  }
                  title={`Contoh: Pilihan ${index + 1}`}
                />
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={item.nilai}
                  onChange={(event) =>
                    ubahOpsi(index, { nilai: event.target.value })
                  }
                  title="Contoh: 100"
                />
                <ActionIconButton
                  symbol="×"
                  label={`Hapus opsi ${index + 1}`}
                  tone="danger"
                  onClick={() => hapusOpsi(index)}
                />
              </div>
            ))}

            {opsi.length === 0 && (
              <p className="text-xs text-(--md-sys-color-on-surface-variant)">
                Belum ada opsi. Klik “+ Opsi”.
              </p>
            )}
          </div>
        )}

        <Input
          label="Deskripsi (opsional)"
          value={deskripsi}
          onChange={(event) => setDeskripsi(event.target.value)}
          title="Contoh: Tulis langkah pengukuran"
        />

        <Checkbox
          label="Wajib diisi"
          checked={wajib}
          onCheckedChange={setWajib}
        />

        <p className="text-xs text-(--md-sys-color-on-surface-variant)">
          Kolom angka, timer, slider, pilihan, dan centang dihitung ke nilai
          akhir. Kolom teks hanya tersimpan sebagai catatan. Nilai
          kelompok/plug otomatis diwarisi ke semua anggotanya.
        </p>

        {error && <p className="text-xs text-red-500">{error}</p>}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="text" onClick={onClose}>
            Batal
          </Button>
          <Button variant="filled" onClick={simpan}>
            Simpan
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
