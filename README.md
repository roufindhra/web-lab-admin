# Lab SGG Admin — Panel Admin Laboratorium

**Proyek:** Lab SGG Admin
**Versi:** 2.1.0

Panel administrasi untuk Laboratorium Survei Geodesi dan Geometri UPN "Veteran" Yogyakarta. Aplikasi ini dipakai dosen dan asisten untuk mengelola praktikum, kurikulum, penilaian, inventaris alat, peminjaman, dan harga sewa.

## Tech Stack

| Komponen | Versi |
|---|---|
| React | 19.2.x |
| Vite | 8.2.x |
| TypeScript | ~6.0.2 |
| React Router DOM | 7.18.x |
| Tailwind CSS | 4.3.x |

Pendukung: Material Design 3 tokens, `@dnd-kit` (drag-and-drop), `exceljs` (ekspor data mentah), `driver.js` (walkthrough), `lucide-react`, `clsx`, dan `tailwind-merge`.

## Fitur

### 1. Autentikasi dan Hak Akses

- Login dosen/asisten memakai NIP atau NIM.
- Token Sanctum disimpan di browser dan dikirim sebagai `Authorization: Bearer`.
- Route terlindungi; halaman tertentu hanya untuk dosen.
- Pembatasan akses per praktikum dan per plug ampuan asisten.
- Modal error global, indikator loading, dan tema terang/gelap.

### 2. Dashboard

- Profil pengguna dan role.
- Daftar pengajuan peminjaman yang menunggu persetujuan.
- Daftar alat yang sedang keluar.
- Jadwal praktikum 8 hari ke depan.

### 3. Mahasiswa dan Asisten

- Pencarian, filter angkatan/status, dan pengurutan tabel mahasiswa.
- Edit data mahasiswa, status aktif, dan penugasan praktikum/plug.
- Import mahasiswa dari CSV secara asynchronous beserta status proses.
- Pengelolaan asisten: jadikan/lepas asisten, status aktif, dan reset password.

### 4. Praktikum, Plug, dan Kelompok

- CRUD praktikum: label, semester, slug, status aktif, dan plug/jadwal.
- Assign mahasiswa ke plug.
- Pengaturan kelompok per plug.
- Halaman detail praktikum berisi pertemuan, penilaian, plug, jadwal, dan akses ke penilaian ujian.

### 5. Kurikulum dan Pertemuan

- CRUD materi kurikulum beserta deskripsi rich text.
- Pencarian materi dan pengurutan ulang dengan drag-and-drop.
- Arsip dan pulihkan materi.
- CRUD pertemuan: nomor, materi, tanggal, bobot, dan parameter penilaian.
- Input nilai pertemuan per plug dengan tampilan mirip worksheet: navigasi keyboard, sticky header/kolom, validasi 0–100.

### 6. Penilaian Ujian

- CRUD ujian per praktikum dengan tipe UTS/UAS/Kuis/Lainnya, plug, tanggal, dan status draft/aktif/selesai.
- Template penilaian bawaan dan template custom (global/praktikum).
- Kolom penilaian dinamis:
  - tipe **angka** (0–100),
  - **pilihan**,
  - **teks**,
  - **centang**,
  - **timer** dengan aturan waktu dan stopwatch,
  - **slider** 0–100 dengan label ujung minimum/maksimum.
- Cakupan penilaian per kolom: **individu**, **kelompok**, atau **plug**.
- Nilai kelompok/plug otomatis diwarisi ke mahasiswa.
- Filter dan multi-sort per kolom, search server-side.
- Rekap mahasiswa: nilai akhir, status **Lulus / Gagal / Belum dinilai**.
- Autosave nilai dengan debounce + optimistic UI.
- Kategori resmi per komponen/parameter untuk ekspor format kampus.
- Ekspor **Data Mentah** ke Excel.
- Ekspor **Format Kampus** (server-side) dengan kolom Case-based, Project-based, Tugas, Kuis, ETS, EAS, Nilai Akhir, dan Huruf Mutu.
- Konfigurasi ekspor kampus di halaman khusus: pilih mode **Per Komponen** atau **Per Agenda**, atur bobot 6 kategori, dan petakan card pertemuan/ujian ke kolom resmi lewat drag-and-drop.
- Pengaturan bobot ekspor kampus per praktikum dan huruf mutu global.

### 7. Alat dan Peminjaman

- Otorisasi token sementara untuk asisten yang membutuhkan akses edit alat.
- Inventaris alat: CRUD, pencarian, kondisi unit, dan ketersediaan.
- Riwayat/log perubahan alat.
- Persetujuan, penolakan, revisi item, dan pengembalian peminjaman.
- Pengaturan harga sewa per grup alat.

### 8. Pengaturan Akun

- Informasi akun dan ubah password.
- Pengaturan **Huruf Mutu** global untuk ekspor format kampus (khusus dosen).
- Toggle tema dan tour onboarding pada halaman tertentu.

## Struktur Proyek

```text
src/
├── components/       # komponen UI, modal, editor, tabel penilaian
│   ├── modals/
│   ├── ui/
│   └── ujian/
├── contexts/         # auth, error, tema
├── hooks/            # hook tabel, dsb.
├── layouts/          # sidebar, header, footer
├── pages/            # halaman route
├── services/         # client API per domain
├── styles/           # token dan komponen MD3
└── utils/            # format, validasi, ekspor, helper
```

## Menjalankan

```bash
npm install
npm run dev
```

Secara default Vite berjalan di `http://localhost:5173` dan mem-proxy `/api` ke `http://127.0.0.1:8000`.

Environment:

```env
VITE_API_URL=
```

Kosongkan untuk memakai proxy development; isi URL backend untuk deployment terpisah.

Perintah lain:

```bash
npm run build    # build produksi
npm run preview  # preview build
npm run lint     # ESLint
```

## Konvensi Pengembangan

- Komponen dan halaman: `PascalCase`.
- Hook: `camelCase`.
- Service, util, helper: `kebab-case`.
- Branch: `fix/`, `feat/`, `refactor/`, `style/`, `docs/`.
- Commit: `<type>(<scope>): <short summary>`.

## Catatan

- Perhitungan ujian, filter/sort, rekap, dan ekspor format kampus dilakukan di backend.
- Ekspor data mentah masih membuat file Excel di browser setelah mengambil data dari API.
- Data penilaian ujian tidak lagi disimpan di `localStorage`.
