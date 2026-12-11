// Tipe dan helper untuk fitur penilaian ujian.
// Tahap ini masih frontend-only: data disimpan di localStorage dengan
// bentuk yang sengaja dibuat mirip kontrak API agar mudah dipindahkan nanti.

export type TipeUjian = "uts" | "uas" | "kuis" | "lain";
export type KomponenTipe =
  | "angka"
  | "pilihan"
  | "teks"
  | "checkbox"
  | "timer"
  | "rentang";
export type CakupanPenilaian = "individu" | "kelompok" | "plug";
export type UjianStatus = "draft" | "aktif" | "selesai";
export type NormalisasiMode = "0-100" | "mentah";

export type KategoriResmi =
  | "case_based"
  | "project_based"
  | "tugas"
  | "kuis"
  | "ets"
  | "eas";

export const LABEL_KATEGORI_RESMI: Record<KategoriResmi, string> = {
  case_based: "Case-based",
  project_based: "Project-based",
  tugas: "Tugas",
  kuis: "Kuis",
  ets: "ETS",
  eas: "EAS",
};

export interface AturanWaktu {
  detik: number;
  nilai: number;
}

export interface OpsiKomponen {
  label: string;
  nilai: number;
}

export interface UjianKomponen {
  id: string;
  key: string;
  label: string;
  tipe: KomponenTipe;
  cakupan: CakupanPenilaian;
  bobot: number;
  min: number | null;
  max: number | null;
  opsi: OpsiKomponen[];
  /** Aturan skor timer: salah satu sumbu waktu, satunya nilai 0-100. */
  aturanWaktu: AturanWaktu[];
  /** Label ujung slider kiri/kanan untuk komponen rentang. */
  labelMin: string;
  labelMax: string;
  kategoriResmi: KategoriResmi | null;
  wajib: boolean;
  deskripsi: string;
}

export const TIPE_BERBOBOT: KomponenTipe[] = [
  "angka",
  "timer",
  "rentang",
  "checkbox",
  "pilihan",
];

/**
 * Normalisasi opsi pilihan. Data lama hanya menyimpan label (string[]),
 * sehingga diberikan nilai 0 sampai admin mengaturnya.
 */
export function normalisasiOpsi(opsi: unknown): OpsiKomponen[] {
  if (!Array.isArray(opsi)) return [];

  return opsi
    .map((item): OpsiKomponen | null => {
      if (typeof item === "string") {
        const label = item.trim();
        return label === "" ? null : { label, nilai: 0 };
      }

      if (item && typeof item === "object") {
        const data = item as { label?: unknown; nilai?: unknown };
        const label = String(data.label ?? "").trim();
        const nilai = Number(data.nilai);

        return label === ""
          ? null
          : {
              label,
              nilai: Number.isFinite(nilai) ? clamp(nilai, 0, 100) : 0,
            };
      }

      return null;
    })
    .filter((item): item is OpsiKomponen => item !== null);
}

export interface UjianLogika {
  normalisasi: NormalisasiMode;
  pembulatan: number;
  kkm: number | null;
}

export interface Ujian {
  id: string;
  praktikumSlug: string;
  nama: string;
  tipe: TipeUjian;
  plug: string | null;
  tanggal: string | null;
  status: UjianStatus;
  komponen: UjianKomponen[];
  logika: UjianLogika;
  createdAt: string;
  updatedAt: string;
}

export type NilaiKomponen = string | boolean;
export type UjianNilai = Record<string, Record<string, NilaiKomponen>>;

export interface UjianStoreData {
  ujian: Ujian[];
  nilai: Record<string, UjianNilai>;
}

export interface UjianTemplate {
  id: string;
  nama: string;
  scope: "global" | "praktikum";
  praktikumSlug: string | null;
  komponen: UjianKomponen[];
  logika: UjianLogika;
}

export interface UjianInfo {
  nama: string;
  tipe: TipeUjian;
  plug: string | null;
  tanggal: string | null;
  status: UjianStatus;
}

export const LABEL_TIPE_UJIAN: Record<TipeUjian, string> = {
  uts: "UTS",
  uas: "UAS",
  kuis: "Kuis",
  lain: "Lainnya",
};

export const LABEL_STATUS_UJIAN: Record<UjianStatus, string> = {
  draft: "Draft",
  aktif: "Aktif",
  selesai: "Selesai",
};

export const LABEL_KOMPONEN_TIPE: Record<KomponenTipe, string> = {
  angka: "Angka",
  pilihan: "Pilihan",
  teks: "Teks",
  checkbox: "Centang",
  timer: "Timer",
  rentang: "Slider",
};

export const LABEL_CAKUPAN: Record<CakupanPenilaian, string> = {
  individu: "Individu",
  kelompok: "Kelompok",
  plug: "Plug",
};

export const DEFAULT_LOGIKA: UjianLogika = {
  normalisasi: "0-100",
  pembulatan: 0,
  kkm: 60,
};

const STORE_PREFIX = "lab_sgg:ujian:v1:";
const TEMPLATE_KEY = "lab_sgg:ujian-template:v1";

export function uid(prefix = "id"): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2, 10);

  return `${prefix}-${random}`;
}

function sekarang(): string {
  return new Date().toISOString();
}

export function keyDariLabel(label: string, terpakai: string[] = []): string {
  const dasar =
    label
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40) || "komponen";

  let key = dasar;
  let nomor = 2;

  while (terpakai.includes(key)) {
    key = `${dasar}_${nomor}`;
    nomor += 1;
  }

  return key;
}

export function buatKomponen(
  input: Partial<UjianKomponen> & { label: string },
): UjianKomponen {
  const tipe = input.tipe ?? "angka";
  const berbobot = TIPE_BERBOBOT.includes(tipe);

  return {
    id: input.id ?? uid("komponen"),
    key: input.key ?? keyDariLabel(input.label),
    label: input.label,
    tipe,
    cakupan: input.cakupan ?? "individu",
    bobot: berbobot ? (input.bobot ?? 0) : 0,
    min: tipe === "angka" || tipe === "rentang" ? 0 : null,
    max: tipe === "angka" || tipe === "rentang" ? 100 : null,
    opsi: tipe === "pilihan" ? normalisasiOpsi(input.opsi) : [],
    aturanWaktu: tipe === "timer" ? (input.aturanWaktu ?? []) : [],
    labelMin: tipe === "rentang" ? (input.labelMin ?? "") : "",
    labelMax: tipe === "rentang" ? (input.labelMax ?? "") : "",
    kategoriResmi: input.kategoriResmi ?? null,
    wajib: input.wajib ?? true,
    deskripsi: input.deskripsi ?? "",
  };
}

export function buatUjian(
  input: UjianInfo & {
    praktikumSlug: string;
    komponen?: UjianKomponen[];
    logika?: UjianLogika;
  },
): Ujian {
  const waktu = sekarang();

  return {
    id: uid("ujian"),
    praktikumSlug: input.praktikumSlug,
    nama: input.nama,
    tipe: input.tipe,
    plug: input.plug,
    tanggal: input.tanggal,
    status: input.status,
    komponen: (input.komponen ?? []).map(normalisasiKomponen),
    logika: input.logika ?? { ...DEFAULT_LOGIKA },
    createdAt: waktu,
    updatedAt: waktu,
  };
}

export function totalBobot(komponen: UjianKomponen[]): number {
  return komponen.reduce((total, item) => total + (item.bobot || 0), 0);
}

function bulatkan(value: number, desimal: number): number {
  const faktor = 10 ** Math.max(0, Math.min(3, desimal));
  return Math.round(value * faktor) / faktor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Parse "mm:ss", "h:mm:ss", atau detik polos menjadi total detik. */
export function parseDurasi(input: string): number | null {
  const teks = input.trim();
  if (teks === "") return null;

  const bagian = teks.split(":").map((item) => item.trim());
  if (bagian.some((item) => item === "" || !/^\d+$/.test(item))) return null;

  if (bagian.length === 1) {
    const detik = Number(bagian[0]);
    return Number.isFinite(detik) ? detik : null;
  }

  if (bagian.length === 2) {
    const [menit, detik] = bagian.map(Number);
    if (detik >= 60) return null;
    return menit * 60 + detik;
  }

  if (bagian.length === 3) {
    const [jam, menit, detik] = bagian.map(Number);
    if (menit >= 60 || detik >= 60) return null;
    return jam * 3600 + menit * 60 + detik;
  }

  return null;
}

/** Tampilkan total detik sebagai "mm:ss" atau "h:mm:ss". */
export function formatDurasi(detik: number): string {
  if (!Number.isFinite(detik) || detik < 0) return "";

  const total = Math.round(detik);
  const jam = Math.floor(total / 3600);
  const menit = Math.floor((total % 3600) / 60);
  const sisa = total % 60;
  const mm = String(menit).padStart(2, "0");
  const ss = String(sisa).padStart(2, "0");

  return jam > 0 ? `${jam}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Nilai slider disimpan sebagai satu angka ("75").
 *  Format lama "min|max" tetap dibaca sebagai rentang. */
export function parseRentang(
  value: string,
): { min: number; max: number } | null {
  if (value.includes("|")) {
    const [mentahMin, mentahMax] = value.split("|");
    const min = Number(mentahMin);
    const max = Number(mentahMax);

    if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
    if (min < 0 || max > 100 || min > max) return null;

    return { min, max };
  }

  const angka = Number(value);
  if (!Number.isFinite(angka) || angka < 0 || angka > 100) return null;

  return { min: angka, max: angka };
}

export function formatRentang(value: string | undefined): string {
  if (!value) return "";
  const rentang = parseRentang(value);
  if (!rentang) return value;

  return rentang.min === rentang.max
    ? String(rentang.min)
    : `${rentang.min}–${rentang.max}`;
}

/** Skor timer dari aturan titik waktu, diinterpolasi linear antar titik. */
export function nilaiTimer(
  detik: number,
  aturan: AturanWaktu[],
): number | null {
  const titik = [...aturan]
    .filter(
      (item) =>
        Number.isFinite(item.detik) &&
        Number.isFinite(item.nilai) &&
        item.detik >= 0,
    )
    .sort((a, b) => a.detik - b.detik);

  if (titik.length === 0) return null;
  if (detik <= titik[0].detik) return clamp(titik[0].nilai, 0, 100);

  for (let index = 1; index < titik.length; index += 1) {
    const sebelum = titik[index - 1];
    const sesudah = titik[index];

    if (detik <= sesudah.detik) {
      if (sesudah.detik === sebelum.detik) {
        return clamp(sesudah.nilai, 0, 100);
      }

      const posisi =
        (detik - sebelum.detik) / (sesudah.detik - sebelum.detik);
      return clamp(
        sebelum.nilai + posisi * (sesudah.nilai - sebelum.nilai),
        0,
        100,
      );
    }
  }

  return clamp(titik[titik.length - 1].nilai, 0, 100);
}

function skorKomponen(
  komponen: UjianKomponen,
  value: NilaiKomponen,
): number | null {
  if (komponen.bobot <= 0) return null;

  switch (komponen.tipe) {
    case "angka": {
      const angka = Number(value);
      return Number.isFinite(angka) ? clamp(angka, 0, 100) : null;
    }
    case "timer": {
      const detik = Number(value);
      return Number.isFinite(detik) && detik >= 0
        ? nilaiTimer(detik, komponen.aturanWaktu)
        : null;
    }
    case "rentang": {
      const rentang = parseRentang(String(value));
      return rentang ? (rentang.min + rentang.max) / 2 : null;
    }
    case "checkbox": {
      if (typeof value !== "boolean") return null;
      return value ? 100 : 0;
    }
    case "pilihan": {
      const opsi = komponen.opsi.find(
        (item) => item.label === String(value),
      );
      return opsi ? clamp(opsi.nilai, 0, 100) : null;
    }
    default:
      return null;
  }
}

export function terisi(komponen: UjianKomponen, value: NilaiKomponen | undefined): boolean {
  if (value === undefined || value === "") return false;
  if (komponen.tipe === "checkbox") return typeof value === "boolean";
  if (komponen.tipe === "timer") {
    return typeof value === "string" && parseDurasi(value) !== null;
  }
  if (komponen.tipe === "rentang") {
    return typeof value === "string" && parseRentang(value) !== null;
  }
  return String(value).trim() !== "";
}

export function nilaiValid(
  komponen: UjianKomponen,
  value: NilaiKomponen | undefined,
): boolean {
  if (value === undefined || value === "") return true;
  if (typeof value === "boolean") return komponen.tipe === "checkbox";

  switch (komponen.tipe) {
    case "angka": {
      const angka = Number(value);
      return Number.isFinite(angka) && angka >= 0 && angka <= 100;
    }
    case "timer": {
      const detik = Number(value);
      return Number.isFinite(detik) && detik >= 0;
    }
    case "rentang":
      return parseRentang(String(value)) !== null;
    case "pilihan":
      return komponen.opsi.some((item) => item.label === String(value));
    case "teks":
      return true;
    default:
      return true;
  }
}

export interface HasilNilai {
  nilai: number | null;
  lengkap: boolean;
  lulus: boolean | null;
}

export type StatusPenilaian = "lulus" | "gagal" | "belum";

export const LABEL_STATUS_PENILAIAN: Record<StatusPenilaian, string> = {
  lulus: "Lulus",
  gagal: "Gagal",
  belum: "Belum dinilai",
};

/** Status akhir: belum dinilai jika ada isian kurang atau nilai belum bisa
 *  dihitung; Gagal hanya jika KKM ditetapkan dan nilai di bawahnya. */
export function statusPenilaian(hasil: HasilNilai): StatusPenilaian {
  if (!hasil.lengkap || hasil.nilai === null) return "belum";
  return hasil.lulus === false ? "gagal" : "lulus";
}

export function hitungNilai(
  komponen: UjianKomponen[],
  nilai: Record<string, NilaiKomponen> | undefined,
  logika: UjianLogika,
): HasilNilai {
  const data = nilai ?? {};
  let jumlahTerbobot = 0;
  let jumlahBobot = 0;

  for (const item of komponen) {
    const mentah = data[item.key];
    if (mentah === undefined || mentah === "") {
      continue;
    }

    const skor = skorKomponen(item, mentah);
    if (skor === null) continue;

    jumlahTerbobot += clamp(skor, 0, 100) * item.bobot;
    jumlahBobot += item.bobot;
  }

  const nilaiAkhir =
    jumlahBobot > 0 ? bulatkan(jumlahTerbobot / jumlahBobot, logika.pembulatan) : null;

  const lengkap = komponen
    .filter((item) => item.wajib)
    .every((item) => terisi(item, data[item.key]));

  const lulus =
    nilaiAkhir === null || logika.kkm === null ? null : nilaiAkhir >= logika.kkm;

  return { nilai: nilaiAkhir, lengkap, lulus };
}

export interface MahasiswaPenilaian {
  id: number;
  nama: string;
  nim: number;
  kelompok?: string | null;
}

export interface BarisEntitas {
  key: string;
  label: string;
  sublabel?: string;
  memberCount: number;
  /** Data terstruktur untuk filter/sort di tabel nilai. */
  nama?: string;
  nim?: number;
  kelompok?: string | null;
  plug?: string;
}

export interface SectionPenilaian {
  cakupan: CakupanPenilaian;
  judul: string;
  komponen: UjianKomponen[];
  baris: BarisEntitas[];
}

/** Urutkan teks secara alami: 1, 2, 3, 10, 11 (bukan 1, 10, 11, 2). */
export function bandingkanAlami(
  a: string | null | undefined,
  b: string | null | undefined,
): number {
  return String(a ?? "").localeCompare(String(b ?? ""), "id", {
    numeric: true,
    sensitivity: "base",
  });
}

export function kunciEntitas(
  cakupan: CakupanPenilaian,
  entitas: string,
): string {
  return `${cakupan}:${entitas}`;
}

/** Nilai mentah untuk satu entitas. Key lama (id mahasiswa tanpa prefix)
 *  tetap dibaca sebagai nilai individu agar data lama tidak hilang. */
export function nilaiEntitas(
  nilaiUjian: UjianNilai | undefined,
  cakupan: CakupanPenilaian,
  entitas: string,
): Record<string, NilaiKomponen> {
  if (!nilaiUjian) return {};

  const utama = nilaiUjian[kunciEntitas(cakupan, entitas)];
  if (utama) return utama;

  if (cakupan === "individu") return nilaiUjian[entitas] ?? {};
  return {};
}

export function kunciKelompok(
  plug: string,
  kelompok: string | null | undefined,
): string {
  const nama = String(kelompok ?? "").trim() || "Tanpa kelompok";
  return `${plug}::${nama}`;
}

export function entitasKomponen(
  komponen: UjianKomponen,
  mahasiswa: MahasiswaPenilaian,
  plug: string,
): string {
  if (komponen.cakupan === "individu") return String(mahasiswa.id);
  if (komponen.cakupan === "kelompok") {
    return kunciKelompok(plug, mahasiswa.kelompok);
  }
  return plug;
}

export function nilaiPerKomponenMahasiswa(
  komponen: UjianKomponen[],
  nilaiUjian: UjianNilai | undefined,
  mahasiswa: MahasiswaPenilaian,
  plug: string,
): Record<string, NilaiKomponen> {
  const hasil: Record<string, NilaiKomponen> = {};

  for (const item of komponen) {
    const entitas = entitasKomponen(item, mahasiswa, plug);
    const value = nilaiEntitas(nilaiUjian, item.cakupan, entitas)[item.key];
    if (value !== undefined) hasil[item.key] = value;
  }

  return hasil;
}

export function hitungNilaiMahasiswa(
  komponen: UjianKomponen[],
  nilaiUjian: UjianNilai | undefined,
  mahasiswa: MahasiswaPenilaian,
  plug: string,
  logika: UjianLogika,
): HasilNilai {
  return hitungNilai(
    komponen,
    nilaiPerKomponenMahasiswa(komponen, nilaiUjian, mahasiswa, plug),
    logika,
  );
}

export function bangunSectionPenilaian(
  komponen: UjianKomponen[],
  mahasiswa: MahasiswaPenilaian[],
  mahasiswaPerPlug: Record<string, MahasiswaPenilaian[]>,
  daftarPlug: string[],
): SectionPenilaian[] {
  const plugMahasiswa = new Map<number, string>();
  for (const plug of daftarPlug) {
    for (const item of mahasiswaPerPlug[plug] ?? []) {
      if (!plugMahasiswa.has(item.id)) plugMahasiswa.set(item.id, plug);
    }
  }

  const urutIndividu = [...mahasiswa].sort((a, b) => {
    const kelompok = bandingkanAlami(a.kelompok, b.kelompok);
    return kelompok !== 0 ? kelompok : a.nim - b.nim;
  });

  const barisIndividu: BarisEntitas[] = urutIndividu.map((item) => ({
    key: String(item.id),
    label: item.nama,
    sublabel: `${item.nim}${item.kelompok?.trim() ? ` · ${item.kelompok.trim()}` : ""}`,
    memberCount: 1,
    nama: item.nama,
    nim: item.nim,
    kelompok: item.kelompok ?? null,
    plug: plugMahasiswa.get(item.id) ?? "",
  }));

  const barisKelompok: BarisEntitas[] = [];
  const kelompokTerlihat = new Set<string>();

  for (const plug of daftarPlug) {
    const anggota = mahasiswaPerPlug[plug] ?? [];
    const perKelompok = new Map<string, number>();

    for (const item of anggota) {
      const key = kunciKelompok(plug, item.kelompok);
      perKelompok.set(key, (perKelompok.get(key) ?? 0) + 1);
    }

    for (const [key, jumlah] of perKelompok) {
      if (kelompokTerlihat.has(key)) continue;
      kelompokTerlihat.add(key);

      const nama = key.slice(key.indexOf("::") + 2);
      barisKelompok.push({
        key,
        label: nama,
        sublabel: `Plug ${plug}`,
        memberCount: jumlah,
        kelompok: nama,
        plug,
      });
    }
  }

  barisKelompok.sort((a, b) => {
    const plug = bandingkanAlami(a.plug, b.plug);
    return plug !== 0 ? plug : bandingkanAlami(a.label, b.label);
  });

  const barisPlug: BarisEntitas[] = daftarPlug.map((plug) => ({
    key: plug,
    label: `Plug ${plug}`,
    sublabel: `${(mahasiswaPerPlug[plug] ?? []).length} mahasiswa`,
    memberCount: (mahasiswaPerPlug[plug] ?? []).length,
    plug,
  }));

  const urutan: CakupanPenilaian[] = ["individu", "kelompok", "plug"];
  const barisUntuk: Record<CakupanPenilaian, BarisEntitas[]> = {
    individu: barisIndividu,
    kelompok: barisKelompok,
    plug: barisPlug,
  };

  return urutan
    .map((cakupan) => ({
      cakupan,
      judul: `Penilaian ${LABEL_CAKUPAN[cakupan]}`,
      komponen: komponen.filter((item) => item.cakupan === cakupan),
      baris: barisUntuk[cakupan],
    }))
    .filter((section) => section.komponen.length > 0);
}

export function urutkanKomponenCakupan(
  komponen: UjianKomponen[],
  cakupan: CakupanPenilaian,
  urutanBaru: UjianKomponen[],
): UjianKomponen[] {
  let index = 0;

  return komponen.map((item) => {
    if (item.cakupan !== cakupan) return item;
    const berikut = urutanBaru[index];
    index += 1;
    return berikut ?? item;
  });
}

export function instansiasiKomponen(komponen: UjianKomponen[]): UjianKomponen[] {
  return komponen.map((item) => ({
    ...item,
    id: uid("komponen"),
    cakupan: item.cakupan ?? "individu",
    opsi: (item.opsi ?? []).map((opsi) => ({ ...opsi })),
    aturanWaktu: (item.aturanWaktu ?? []).map((aturan) => ({ ...aturan })),
  }));
}

const KOMPONEN_CONTOH = [
  buatKomponen({ label: "Pemahaman Konsep", bobot: 30 }),
  buatKomponen({ label: "Ketepatan Pengukuran", bobot: 40 }),
  buatKomponen({ label: "Analisis Data", bobot: 30, cakupan: "kelompok" }),
  buatKomponen({
    label: "Catatan Asisten",
    tipe: "teks",
    wajib: false,
  }),
];

export const BUILTIN_TEMPLATES: UjianTemplate[] = [
  {
    id: "template-praktikum",
    nama: "Penilaian Praktikum",
    scope: "global",
    praktikumSlug: null,
    komponen: [
      buatKomponen({ label: "Kehadiran", bobot: 10, key: "kehadiran" }),
      buatKomponen({ label: "Tugas", bobot: 20, key: "tugas" }),
      buatKomponen({ label: "Praktik", bobot: 40, key: "praktik" }),
      buatKomponen({
        label: "Laporan",
        bobot: 30,
        key: "laporan",
        cakupan: "kelompok",
      }),
    ],
    logika: { ...DEFAULT_LOGIKA },
  },
  {
    id: "template-ujian-tulis",
    nama: "Ujian Tulis",
    scope: "global",
    praktikumSlug: null,
    komponen: [
      buatKomponen({ label: "Pilihan Ganda", bobot: 40, key: "pilihan_ganda" }),
      buatKomponen({ label: "Essay", bobot: 60, key: "essay" }),
    ],
    logika: { ...DEFAULT_LOGIKA },
  },
  {
    id: "template-presentasi",
    nama: "Presentasi",
    scope: "global",
    praktikumSlug: null,
    komponen: [
      buatKomponen({
        label: "Isi Materi",
        bobot: 40,
        key: "isi_materi",
        cakupan: "kelompok",
      }),
      buatKomponen({ label: "Penyampaian", bobot: 30, key: "penyampaian" }),
      buatKomponen({ label: "Tanya Jawab", bobot: 30, key: "tanya_jawab" }),
    ],
    logika: { ...DEFAULT_LOGIKA },
  },
];

function bacaJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function tulisJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage bisa penuh/disabled; abaikan agar UI tetap berjalan.
  }
}

// Normalisasi data localStorage lama: komponen sebelum fitur cakupan belum
// punya field `cakupan`, jadi default-kan ke individu tanpa menghapus nilai.
function normalisasiKomponen(item: UjianKomponen): UjianKomponen {
  const tipe = item.tipe ?? "angka";
  const berbobot = TIPE_BERBOBOT.includes(tipe);

  return {
    ...item,
    tipe,
    cakupan: item.cakupan ?? "individu",
    opsi: tipe === "pilihan" ? normalisasiOpsi(item.opsi) : [],
    aturanWaktu: Array.isArray(item.aturanWaktu)
      ? item.aturanWaktu
          .filter(
            (aturan) =>
              Number.isFinite(aturan.detik) &&
              Number.isFinite(aturan.nilai),
          )
          .sort((a, b) => a.detik - b.detik)
      : [],
    bobot: berbobot
      ? typeof item.bobot === "number"
        ? item.bobot
        : 0
      : 0,
    min: tipe === "angka" || tipe === "rentang" ? 0 : null,
    max: tipe === "angka" || tipe === "rentang" ? 100 : null,
    labelMin: tipe === "rentang" ? (item.labelMin ?? "") : "",
    labelMax: tipe === "rentang" ? (item.labelMax ?? "") : "",
    kategoriResmi: item.kategoriResmi ?? null,
    wajib: item.wajib ?? true,
    deskripsi: item.deskripsi ?? "",
  };
}

function normalisasiUjian(item: Ujian): Ujian {
  return {
    ...item,
    komponen: Array.isArray(item.komponen)
      ? item.komponen.map(normalisasiKomponen)
      : [],
    logika: item.logika ?? { ...DEFAULT_LOGIKA },
  };
}

function normalisasiTemplate(item: UjianTemplate): UjianTemplate {
  return {
    ...item,
    komponen: Array.isArray(item.komponen)
      ? item.komponen.map(normalisasiKomponen)
      : [],
    logika: item.logika ?? { ...DEFAULT_LOGIKA },
  };
}

function storeContoh(slug: string): UjianStoreData {
  return {
    ujian: [
      {
        id: uid("ujian"),
        praktikumSlug: slug,
        nama: "Ujian Praktikum (contoh)",
        tipe: "uas",
        plug: null,
        tanggal: null,
        status: "draft",
        komponen: KOMPONEN_CONTOH.map((item) => ({
          ...item,
          id: uid("komponen"),
        })),
        logika: { ...DEFAULT_LOGIKA },
        createdAt: sekarang(),
        updatedAt: sekarang(),
      },
    ],
    nilai: {},
  };
}

export function bacaUjianStore(
  slug: string,
  seed = true,
): UjianStoreData {
  const key = `${STORE_PREFIX}${slug}`;
  const tersimpan = bacaJson<UjianStoreData>(key);

  if (tersimpan && Array.isArray(tersimpan.ujian)) {
    return {
      ujian: tersimpan.ujian.map(normalisasiUjian),
      nilai: tersimpan.nilai && typeof tersimpan.nilai === "object" ? tersimpan.nilai : {},
    };
  }

  if (!seed) return { ujian: [], nilai: {} };

  const contoh = storeContoh(slug);
  tulisJson(key, contoh);
  return contoh;
}

export function tulisUjianStore(slug: string, data: UjianStoreData): void {
  tulisJson(`${STORE_PREFIX}${slug}`, data);
}

export function bacaTemplate(): UjianTemplate[] {
  const tersimpan = bacaJson<UjianTemplate[]>(TEMPLATE_KEY);
  return Array.isArray(tersimpan) ? tersimpan.map(normalisasiTemplate) : [];
}

export function tulisTemplate(templates: UjianTemplate[]): void {
  tulisJson(TEMPLATE_KEY, templates);
}

export function templateTersedia(
  templates: UjianTemplate[],
  slug: string,
): UjianTemplate[] {
  return [
    ...BUILTIN_TEMPLATES,
    ...templates.filter(
      (item) => item.scope === "global" || item.praktikumSlug === slug,
    ),
  ];
}
