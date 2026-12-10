import type { Cell } from "exceljs";
import type { AssignMahasiswa, Jadwal, NilaiMahasiswa, Pertemuan } from "@/services";
import {
  LABEL_CAKUPAN,
  LABEL_KOMPONEN_TIPE,
  LABEL_STATUS_UJIAN,
  LABEL_TIPE_UJIAN,
  TIPE_BERBOBOT,
  bandingkanAlami,
  bangunSectionPenilaian,
  formatDurasi,
  formatRentang,
  hitungNilai,
  hitungNilaiMahasiswa,
  nilaiEntitas,
  nilaiPerKomponenMahasiswa,
  totalBobot,
  type CakupanPenilaian,
  type MahasiswaPenilaian,
  type NilaiKomponen,
  type Ujian,
  type UjianKomponen,
  type UjianNilai,
} from "@/utils/ujian";

const HEADER_FILL = "FF0E7490";
const HEADER_TEXT = "FFFFFFFF";
const SUBHEADER_FILL = "FFE0F2FE";
const ZEBRA_FILL = "FFF8FAFC";
const BORDER_COLOR = "FFCBD5E1";

const THIN_BORDER = {
  top: { style: "thin" as const, color: { argb: BORDER_COLOR } },
  left: { style: "thin" as const, color: { argb: BORDER_COLOR } },
  bottom: { style: "thin" as const, color: { argb: BORDER_COLOR } },
  right: { style: "thin" as const, color: { argb: BORDER_COLOR } },
};

const JUDUL_KOLOM: Record<CakupanPenilaian, string> = {
  individu: "Mahasiswa",
  kelompok: "Kelompok",
  plug: "Plug",
};

export interface EksporNilaiInput {
  praktikum: {
    slug: string;
    label: string;
    semester: string;
    plugs: Jadwal[];
  };
  ujianList: Ujian[];
  nilaiUjian: Record<string, UjianNilai>;
  mahasiswaPerPlug: Record<string, AssignMahasiswa[]>;
  pertemuan: Pertemuan[];
  nilaiPertemuanPerPlug: Record<string, NilaiMahasiswa[]>;
}

interface BarisMahasiswa extends MahasiswaPenilaian {
  plug: string;
}

interface HasilPertemuan {
  nilai: number | null;
  params: Record<string, number | null>;
}

function styleHeader(cell: Cell, sub = false): void {
  cell.font = { bold: true, color: { argb: sub ? "FF0F172A" : HEADER_TEXT } };
  cell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: sub ? SUBHEADER_FILL : HEADER_FILL },
  };
  cell.alignment = {
    horizontal: "center",
    vertical: "middle",
    wrapText: true,
  };
  cell.border = THIN_BORDER;
}

function applyBorder(cell: Cell): void {
  cell.border = THIN_BORDER;
}

function namaSheet(prefix: string, nama: string, terpakai: Set<string>): string {
  const dasar =
    `${prefix} ${nama}`
      .replace(/[\\/?*[\]:]/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 31) || prefix;

  let hasil = dasar;
  let nomor = 2;

  while (terpakai.has(hasil)) {
    const suffix = ` (${nomor})`;
    hasil = `${dasar.slice(0, 31 - suffix.length)}${suffix}`;
    nomor += 1;
  }

  terpakai.add(hasil);
  return hasil;
}

function tanggalNama(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
}

function teksTanggal(): string {
  const now = new Date();
  return now.toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function susunMahasiswa(
  mahasiswaPerPlug: Record<string, AssignMahasiswa[]>,
): BarisMahasiswa[] {
  const unik = new Map<number, BarisMahasiswa>();

  for (const [plug, daftar] of Object.entries(mahasiswaPerPlug)) {
    for (const item of daftar) {
      if (unik.has(item.id)) continue;
      unik.set(item.id, {
        id: item.id,
        nama: item.nama,
        nim: item.nim,
        kelompok: item.kelompok ?? null,
        plug,
      });
    }
  }

  return [...unik.values()].sort((a, b) => {
    const plug = bandingkanAlami(a.plug, b.plug);
    if (plug !== 0) return plug;
    const kelompok = bandingkanAlami(a.kelompok, b.kelompok);
    return kelompok !== 0 ? kelompok : a.nim - b.nim;
  });
}

function susunNilaiPertemuan(
  nilaiPertemuanPerPlug: Record<string, NilaiMahasiswa[]>,
): Map<number, NilaiMahasiswa["nilai"]> {
  const hasil = new Map<number, NilaiMahasiswa["nilai"]>();

  for (const daftar of Object.values(nilaiPertemuanPerPlug)) {
    for (const row of daftar) {
      const sebelumnya = hasil.get(row.mahasiswa_id) ?? {};
      hasil.set(row.mahasiswa_id, { ...sebelumnya, ...row.nilai });
    }
  }

  return hasil;
}

function hitungPertemuan(
  pertemuan: Pertemuan,
  nilai: NilaiMahasiswa["nilai"] | undefined,
): HasilPertemuan {
  const data = nilai?.[String(pertemuan.id)] ?? {};
  const params: Record<string, number | null> = {};
  let jumlahTerbobot = 0;
  let jumlahBobot = 0;

  for (const parameter of pertemuan.parameter) {
    const mentah = data[parameter.nama];
    const angka =
      mentah === undefined || mentah === null ? null : Number(mentah);

    if (angka === null || !Number.isFinite(angka)) {
      params[parameter.nama] = null;
      continue;
    }

    params[parameter.nama] = angka;

    if (parameter.bobot > 0) {
      jumlahTerbobot += angka * parameter.bobot;
      jumlahBobot += parameter.bobot;
    }
  }

  return {
    nilai:
      jumlahBobot > 0
        ? Math.round((jumlahTerbobot / jumlahBobot) * 100) / 100
        : null,
    params,
  };
}

function isiInfo(
  workbook: import("exceljs").Workbook,
  input: EksporNilaiInput,
): void {
  const ws = workbook.addWorksheet("Info");
  ws.getColumn(1).width = 22;
  ws.getColumn(2).width = 36;
  ws.getColumn(3).width = 16;
  ws.getColumn(4).width = 12;
  ws.getColumn(5).width = 14;
  ws.getColumn(6).width = 12;
  ws.getColumn(7).width = 14;

  ws.mergeCells("A1:G1");
  const judul = ws.getCell("A1");
  judul.value = "Rekap Nilai Praktikum";
  judul.font = { bold: true, size: 16, color: { argb: HEADER_TEXT } };
  judul.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: HEADER_FILL },
  };
  judul.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 28;

  ws.mergeCells("A2:G2");
  const catatan = ws.getCell("A2");
  catatan.value =
    "Ekspor mentah untuk penyesuaian di Excel. Belum menggunakan format resmi kampus.";
  catatan.font = { italic: true, size: 9, color: { argb: "FF475569" } };
  catatan.alignment = { horizontal: "center", vertical: "middle" };

  const info: Array<[string, string | number]> = [
    ["Praktikum", input.praktikum.label],
    ["Semester", input.praktikum.semester],
    ["Slug", input.praktikum.slug],
    ["Waktu Ekspor", teksTanggal()],
    ["Jumlah Mahasiswa", susunMahasiswa(input.mahasiswaPerPlug).length],
    ["Jumlah Ujian", input.ujianList.length],
    ["Jumlah Pertemuan", input.pertemuan.length],
  ];

  info.forEach(([label, value], index) => {
    const row = index + 4;
    const cellLabel = ws.getCell(row, 1);
    const cellValue = ws.getCell(row, 2);
    cellLabel.value = label;
    cellValue.value = value;
    styleHeader(cellLabel, true);
    applyBorder(cellValue);
    cellValue.font = { bold: false };
  });

  let row = info.length + 6;

  ws.mergeCells(row, 1, row, 7);
  const judulUjian = ws.getCell(row, 1);
  judulUjian.value = "Daftar Ujian";
  styleHeader(judulUjian, true);
  row += 1;

  const headerUjian = [
    "Nama Ujian",
    "Tipe",
    "Plug",
    "Status",
    "Total Bobot",
    "Jumlah Kolom",
    "KKM",
  ];
  headerUjian.forEach((label, index) => {
    const cell = ws.getCell(row, index + 1);
    cell.value = label;
    styleHeader(cell);
  });
  row += 1;

  for (const ujian of input.ujianList) {
    const values = [
      ujian.nama,
      LABEL_TIPE_UJIAN[ujian.tipe],
      ujian.plug ? `Plug ${ujian.plug}` : "Semua plug",
      LABEL_STATUS_UJIAN[ujian.status],
      `${totalBobot(ujian.komponen)}%`,
      ujian.komponen.length,
      ujian.logika.kkm ?? "-",
    ];
    values.forEach((value, index) => {
      const cell = ws.getCell(row, index + 1);
      cell.value = value;
      applyBorder(cell);
      cell.alignment = { vertical: "middle", wrapText: true };
    });
    row += 1;
  }

  row += 1;
  ws.mergeCells(row, 1, row, 7);
  const judulKomponen = ws.getCell(row, 1);
  judulKomponen.value = "Daftar Komponen Penilaian";
  styleHeader(judulKomponen, true);
  row += 1;

  const headerKomponen = [
    "Ujian",
    "Komponen",
    "Cakupan",
    "Tipe",
    "Bobot",
    "Key",
    "Wajib",
  ];
  headerKomponen.forEach((label, index) => {
    const cell = ws.getCell(row, index + 1);
    cell.value = label;
    styleHeader(cell);
  });
  row += 1;

  for (const ujian of input.ujianList) {
    for (const komponen of ujian.komponen) {
      const values = [
        ujian.nama,
        komponen.label,
        LABEL_CAKUPAN[komponen.cakupan],
        LABEL_KOMPONEN_TIPE[komponen.tipe],
        TIPE_BERBOBOT.includes(komponen.tipe) ? `${komponen.bobot}%` : "-",
        komponen.key,
        komponen.wajib ? "Ya" : "Tidak",
      ];
      values.forEach((value, index) => {
        const cell = ws.getCell(row, index + 1);
        cell.value = value;
        applyBorder(cell);
        cell.alignment = { vertical: "middle", wrapText: true };
      });
      row += 1;
    }
  }

}

function nilaiTampilan(
  komponen: UjianKomponen,
  value: NilaiKomponen | undefined,
): string | number | null {
  if (typeof value === "boolean") return value ? "Ya" : "Tidak";
  if (typeof value === "number") return value;
  if (typeof value !== "string" || value.trim() === "") return null;

  if (komponen.tipe === "timer") {
    const detik = Number(value);
    return Number.isFinite(detik) ? formatDurasi(detik) : value;
  }

  if (komponen.tipe === "rentang") {
    return formatRentang(value) || null;
  }

  return value;
}

function isiRekap(
  workbook: import("exceljs").Workbook,
  input: EksporNilaiInput,
  mahasiswa: BarisMahasiswa[],
  nilaiPertemuan: Map<number, NilaiMahasiswa["nilai"]>,
): void {
  const ws = workbook.addWorksheet("Rekap Nilai", {
    views: [{ state: "frozen", xSplit: 5, ySplit: 3 }],
  });

  const labelKolom = ["No", "NIM", "Nama", "Kelompok", "Plug"];
  let kolom = 1;

  for (const label of labelKolom) {
    const cell = ws.getCell(1, kolom);
    cell.value = label;
    ws.mergeCells(1, kolom, 3, kolom);
    for (let row = 1; row <= 3; row += 1) {
      styleHeader(ws.getCell(row, kolom));
    }
    ws.getColumn(kolom).width = kolom === 3 ? 32 : kolom === 4 ? 16 : 8;
    kolom += 1;
  }

  if (input.ujianList.length > 0) {
    const mulai = kolom;
    const lebar = input.ujianList.reduce(
      (total, ujian) => total + ujian.komponen.length + 1,
      0,
    );
    const akhir = mulai + lebar - 1;

    if (akhir > mulai) ws.mergeCells(1, mulai, 1, akhir);
    const cell = ws.getCell(1, mulai);
    cell.value = "Ujian";
    for (let index = mulai; index <= akhir; index += 1) {
      styleHeader(ws.getCell(1, index));
    }

    let sub = mulai;
    for (const ujian of input.ujianList) {
      const lebarUjian = ujian.komponen.length + 1;
      const subAkhir = sub + lebarUjian - 1;

      if (lebarUjian > 1) ws.mergeCells(2, sub, 2, subAkhir);
      const headerUjian = ws.getCell(2, sub);
      headerUjian.value = `${ujian.nama} (${totalBobot(ujian.komponen)}%)`;
      for (let index = sub; index <= subAkhir; index += 1) {
        styleHeader(ws.getCell(2, index), true);
      }

      ujian.komponen.forEach((komponen, index) => {
        const header = ws.getCell(3, sub + index);
        header.value =
          TIPE_BERBOBOT.includes(komponen.tipe)
            ? `${komponen.label} (${komponen.bobot}%)`
            : komponen.label;
        styleHeader(header, true);
        ws.getColumn(sub + index).width = 14;
      });

      const total = ws.getCell(3, subAkhir);
      total.value = "Total";
      styleHeader(total, true);
      ws.getColumn(subAkhir).width = 10;

      sub = subAkhir + 1;
    }

    kolom = akhir + 1;
  }

  if (input.pertemuan.length > 0) {
    const mulai = kolom;
    const lebar = input.pertemuan.reduce(
      (total, pertemuan) =>
        total + Math.max(1, pertemuan.parameter.length) + 1,
      0,
    );
    const akhir = mulai + lebar - 1;

    if (akhir > mulai) ws.mergeCells(1, mulai, 1, akhir);
    const cell = ws.getCell(1, mulai);
    cell.value = "Pertemuan";
    for (let index = mulai; index <= akhir; index += 1) {
      styleHeader(ws.getCell(1, index));
    }

    let sub = mulai;
    for (const pertemuan of input.pertemuan) {
      const parameter =
        pertemuan.parameter.length > 0
          ? pertemuan.parameter
          : [{ nama: "Nilai", bobot: 0 }];
      const lebarPertemuan = parameter.length + 1;
      const subAkhir = sub + lebarPertemuan - 1;

      if (lebarPertemuan > 1) ws.mergeCells(2, sub, 2, subAkhir);
      const headerPertemuan = ws.getCell(2, sub);
      headerPertemuan.value = `M${pertemuan.nomor} (${pertemuan.bobot}%)`;
      for (let index = sub; index <= subAkhir; index += 1) {
        styleHeader(ws.getCell(2, index), true);
      }

      parameter.forEach((item, index) => {
        const header = ws.getCell(3, sub + index);
        header.value =
          item.bobot > 0 ? `${item.nama} (${item.bobot}%)` : item.nama;
        styleHeader(header, true);
        ws.getColumn(sub + index).width = 14;
      });

      const total = ws.getCell(3, subAkhir);
      total.value = "Total";
      styleHeader(total, true);
      ws.getColumn(subAkhir).width = 10;

      sub = subAkhir + 1;
    }
  }

  ws.getRow(1).height = 22;
  ws.getRow(2).height = 34;
  ws.getRow(3).height = 32;

  mahasiswa.forEach((item, index) => {
    const row = index + 4;
    const values: Array<string | number | null> = [
      index + 1,
      item.nim,
      item.nama,
      item.kelompok?.trim() || "-",
      item.plug,
    ];

    for (const ujian of input.ujianList) {
      const nilaiKomponen = nilaiPerKomponenMahasiswa(
        ujian.komponen,
        input.nilaiUjian[ujian.id],
        item,
        item.plug,
      );

      for (const komponen of ujian.komponen) {
        values.push(nilaiTampilan(komponen, nilaiKomponen[komponen.key]));
      }

      values.push(
        hitungNilaiMahasiswa(
          ujian.komponen,
          input.nilaiUjian[ujian.id],
          item,
          item.plug,
          ujian.logika,
        ).nilai,
      );
    }

    for (const pertemuan of input.pertemuan) {
      const hasil = hitungPertemuan(pertemuan, nilaiPertemuan.get(item.id));
      const parameter =
        pertemuan.parameter.length > 0
          ? pertemuan.parameter
          : [{ nama: "Nilai", bobot: 0 }];

      for (const param of parameter) {
        values.push(hasil.params[param.nama] ?? null);
      }
      values.push(hasil.nilai);
    }

    values.forEach((value, colIndex) => {
      const cell = ws.getCell(row, colIndex + 1);
      cell.value = value;
      applyBorder(cell);
      if (typeof value === "number") cell.numFmt = "0.##";
      cell.alignment = {
        vertical: "middle",
        horizontal: colIndex < 5 ? "left" : "center",
      };
      if (index % 2 === 1) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: ZEBRA_FILL },
        };
      }
    });
  });
}

function isiSheetUjian(
  workbook: import("exceljs").Workbook,
  input: EksporNilaiInput,
  ujian: Ujian,
  mahasiswa: BarisMahasiswa[],
  terpakai: Set<string>,
): void {
  const ws = workbook.addWorksheet(namaSheet("", ujian.nama, terpakai), {
    views: [{ state: "frozen", ySplit: 2 }],
  });

  const daftarPlug = ujian.plug
    ? input.praktikum.plugs
        .map((jadwal) => jadwal.plug)
        .filter((plug) => plug === ujian.plug)
    : input.praktikum.plugs.map((jadwal) => jadwal.plug);

  const sections = bangunSectionPenilaian(
    ujian.komponen,
    mahasiswa,
    Object.fromEntries(
      Object.entries(input.mahasiswaPerPlug).map(([plug, daftar]) => [
        plug,
        daftar,
      ]),
    ),
    daftarPlug,
  );

  ws.getColumn(1).width = 30;
  for (let index = 2; index <= ujian.komponen.length + 2; index += 1) {
    ws.getColumn(index).width = 14;
  }

  const jumlahKolom = Math.max(2, ujian.komponen.length + 2);
  ws.mergeCells(1, 1, 1, jumlahKolom);
  const judul = ws.getCell(1, 1);
  judul.value = `Ujian: ${ujian.nama}`;
  judul.font = { bold: true, size: 14, color: { argb: HEADER_TEXT } };
  judul.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: HEADER_FILL },
  };
  judul.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 26;

  ws.mergeCells(2, 1, 2, jumlahKolom);
  const meta = ws.getCell(2, 1);
  meta.value = [
    LABEL_TIPE_UJIAN[ujian.tipe],
    ujian.plug ? `Plug ${ujian.plug}` : "Semua plug",
    LABEL_STATUS_UJIAN[ujian.status],
    `Total bobot ${totalBobot(ujian.komponen)}%`,
    `KKM ${ujian.logika.kkm ?? "-"}`,
  ].join(" · ");
  meta.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  meta.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: SUBHEADER_FILL },
  };
  applyBorder(meta);
  ws.getRow(2).height = 22;

  let row = 4;

  if (sections.length === 0) {
    ws.getCell(row, 1).value = "Belum ada komponen penilaian.";
    row += 1;
  }

  for (const section of sections) {
    const lebar = Math.max(2, section.komponen.length + 2);
    ws.mergeCells(row, 1, row, lebar);
    const sectionTitle = ws.getCell(row, 1);
    sectionTitle.value = `${section.judul} (bobot ${totalBobot(section.komponen)}%)`;
    styleHeader(sectionTitle, true);
    row += 1;

    const headerCells: Array<[string, number]> = [
      [JUDUL_KOLOM[section.cakupan], 1],
      ...section.komponen.map(
        (komponen, index) =>
          [
            TIPE_BERBOBOT.includes(komponen.tipe)
              ? `${komponen.label} (${komponen.bobot}%)`
              : komponen.label,
            index + 2,
          ] as [string, number],
      ),
      ["Subtotal", section.komponen.length + 2],
    ];

    for (const [label, col] of headerCells) {
      const cell = ws.getCell(row, col);
      cell.value = label;
      styleHeader(cell);
    }
    ws.getRow(row).height = 32;
    row += 1;

    if (section.baris.length === 0) {
      ws.mergeCells(row, 1, row, Math.max(2, lebar));
      const cell = ws.getCell(row, 1);
      cell.value = "Belum ada data.";
      applyBorder(cell);
      row += 1;
    }

    section.baris.forEach((baris, index) => {
      const dataNilai = nilaiEntitas(
        input.nilaiUjian[ujian.id],
        section.cakupan,
        baris.key,
      );
      const hasil = hitungNilai(section.komponen, dataNilai, ujian.logika);

      const label = ws.getCell(row, 1);
      label.value = baris.sublabel
        ? `${baris.label}\n${baris.sublabel}`
        : baris.label;
      label.alignment = { vertical: "middle", wrapText: true };
      applyBorder(label);

      section.komponen.forEach((komponen, komponenIndex) => {
        const value = dataNilai[komponen.key];
        const cell = ws.getCell(row, komponenIndex + 2);
        cell.value = nilaiTampilan(komponen, value);
        cell.alignment = { horizontal: "center", vertical: "middle" };
        applyBorder(cell);
        if (index % 2 === 1) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: ZEBRA_FILL },
          };
        }
      });

      const subtotal = ws.getCell(row, section.komponen.length + 2);
      subtotal.value = hasil.nilai;
      subtotal.numFmt = "0.##";
      subtotal.font = { bold: true };
      subtotal.alignment = { horizontal: "center", vertical: "middle" };
      applyBorder(subtotal);
      row += 1;
    });

    row += 1;
  }
}

function isiSheetPertemuan(
  workbook: import("exceljs").Workbook,
  input: EksporNilaiInput,
  mahasiswa: BarisMahasiswa[],
  nilaiPertemuan: Map<number, NilaiMahasiswa["nilai"]>,
  terpakai: Set<string>,
): void {
  if (input.pertemuan.length === 0) return;

  const ws = workbook.addWorksheet(namaSheet("", "Pertemuan", terpakai), {
    views: [{ state: "frozen", xSplit: 5, ySplit: 2 }],
  });

  const labelKolom = ["No", "NIM", "Nama", "Kelompok", "Plug"];
  labelKolom.forEach((label, index) => {
    const cell = ws.getCell(1, index + 1);
    cell.value = label;
    styleHeader(cell);
    ws.mergeCells(1, index + 1, 2, index + 1);
    ws.getColumn(index + 1).width =
      index === 2 ? 32 : index === 3 ? 16 : index === 4 ? 8 : 8;
  });

  let kolom = 6;

  for (const pertemuan of input.pertemuan) {
    const parameter =
      pertemuan.parameter.length > 0
        ? pertemuan.parameter
        : [{ nama: "Nilai", bobot: 0 }];
    const mulai = kolom;
    const akhir = kolom + parameter.length; // + kolom Total

    if (akhir > mulai) ws.mergeCells(1, mulai, 1, akhir);
    const cell = ws.getCell(1, mulai);
    cell.value = `M${pertemuan.nomor}`;
    styleHeader(cell);

    for (let index = mulai; index <= akhir; index += 1) {
      styleHeader(ws.getCell(1, index));
    }

    parameter.forEach((item, index) => {
      const header = ws.getCell(2, mulai + index);
      header.value =
        item.bobot > 0 ? `${item.nama} (${item.bobot}%)` : item.nama;
      styleHeader(header, true);
    });

    const totalHeader = ws.getCell(2, akhir);
    totalHeader.value = "Total";
    styleHeader(totalHeader, true);

    kolom = akhir + 1;
  }

  ws.getRow(1).height = 22;
  ws.getRow(2).height = 32;

  mahasiswa.forEach((item, index) => {
    const row = index + 3;
    const values: Array<string | number | null> = [
      index + 1,
      item.nim,
      item.nama,
      item.kelompok?.trim() || "-",
      item.plug,
    ];

    const nilai = nilaiPertemuan.get(item.id);

    for (const pertemuan of input.pertemuan) {
      const hasil = hitungPertemuan(pertemuan, nilai);
      const parameter =
        pertemuan.parameter.length > 0
          ? pertemuan.parameter
          : [{ nama: "Nilai", bobot: 0 }];

      for (const param of parameter) {
        values.push(hasil.params[param.nama] ?? null);
      }
      values.push(hasil.nilai);
    }

    values.forEach((value, colIndex) => {
      const cell = ws.getCell(row, colIndex + 1);
      cell.value = value;
      applyBorder(cell);
      if (typeof value === "number") cell.numFmt = "0.##";
      cell.alignment =
        colIndex < 5
          ? { vertical: "middle" }
          : { horizontal: "center", vertical: "middle" };
      if (index % 2 === 1) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: ZEBRA_FILL },
        };
      }
    });
  });
}

export async function eksporNilaiPraktikumExcel(
  input: EksporNilaiInput,
): Promise<void> {
  const excel = await import("exceljs");
  const workbook = new excel.Workbook();

  workbook.creator = "Lab SGG Admin";
  workbook.created = new Date();

  const mahasiswa = susunMahasiswa(input.mahasiswaPerPlug);
  const nilaiPertemuan = susunNilaiPertemuan(input.nilaiPertemuanPerPlug);
  const terpakai = new Set<string>();

  isiInfo(workbook, input);
  isiRekap(workbook, input, mahasiswa, nilaiPertemuan);

  for (const ujian of input.ujianList) {
    isiSheetUjian(workbook, input, ujian, mahasiswa, terpakai);
  }

  isiSheetPertemuan(workbook, input, mahasiswa, nilaiPertemuan, terpakai);

  workbook.eachSheet((sheet) => {
    sheet.properties.defaultRowHeight = 18;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `Nilai_${input.praktikum.slug}_${tanggalNama()}.xlsx`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
