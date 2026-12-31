import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { ErrorProvider } from '@/contexts/ErrorContext'
import AdminLayout from '@/layouts/AdminLayout'
import ProtectedRoute from '@/components/ProtectedRoute'
import { DosenRoute, PraktikumRoute } from '@/components/AccessRoute'
import Login from '@/pages/Login'
import Dashboard from '@/pages/Dashboard'
import Students from '@/pages/Students'
import DosenPage from '@/pages/Dosen'
import AsistenPage from '@/pages/Asisten'
import AlatLogPage from '@/pages/AlatLog'
import PeminjamanPage from '@/pages/AlatPeminjaman'
import HargaSewaPage from '@/pages/HargaSewa'
import PraktikumPage from '@/pages/Praktikum'
import PraktikumDetail from '@/pages/PraktikumDetail'
import PraktikumHarian from '@/pages/PraktikumHarian'
import PraktikumTugas from '@/pages/PraktikumTugas'
import PraktikumUjian from '@/pages/PraktikumUjian'
import PraktikumUjianDetail from '@/pages/PraktikumUjianDetail'
import PraktikumEksporKampus from '@/pages/PraktikumEksporKampus'
import Kurikulum from '@/pages/Kurikulum'
import KurikulumDetail from '@/pages/KurikulumDetail'
import PengaturanAkun from '@/pages/PengaturanAkun'
import DashboardAlat from './pages/Alat'
import AlatInventarisPage from '@/pages/AlatInventaris'
import KemahKerja from '@/pages/KemahKerja'
import KemahKerjaDetail from '@/pages/KemahKerjaDetail'
import KemahKerjaKegiatan from '@/pages/KemahKerjaKegiatan'
import KemahKerjaKelompok from '@/pages/KemahKerjaKelompok'
import KemahKerjaPeserta from '@/pages/KemahKerjaPeserta'
import KemahKerjaPenilaian from '@/pages/KemahKerjaPenilaian'

export default function App() {
  return (
    <BrowserRouter>
      <ErrorProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="mahasiswa" element={<Students />} />
            <Route
              path="asisten"
              element={
                <DosenRoute>
                  <AsistenPage />
                </DosenRoute>
              }
            />
            <Route
              path="dosen"
              element={
                <DosenRoute>
                  <DosenPage />
                </DosenRoute>
              }
            />
            <Route path="alat" element={<DashboardAlat />} />
            <Route path="alat-invent" element={<AlatInventarisPage />} />
            <Route
              path="alat-log"
              element={
                <DosenRoute>
                  <AlatLogPage />
                </DosenRoute>
              }
            />
            <Route path="alat-peminjaman" element={<PeminjamanPage />} />
            <Route
              path="harga-sewa"
              element={
                <DosenRoute>
                  <HargaSewaPage />
                </DosenRoute>
              }
            />
            <Route path="praktikum" element={<PraktikumPage />} />
            <Route
              path="praktikum/:slug"
              element={
                <PraktikumRoute>
                  <PraktikumDetail />
                </PraktikumRoute>
              }
            >
              <Route index element={<PraktikumHarian />} />
              <Route path="tugas" element={<PraktikumTugas />} />
              <Route path="ujian" element={<PraktikumUjian />} />
            </Route>
            <Route
              path="praktikum/:slug/ujian/:ujianId"
              element={
                <PraktikumRoute>
                  <PraktikumUjianDetail />
                </PraktikumRoute>
              }
            />
            <Route
              path="praktikum/:slug/ekspor-kampus"
              element={
                <DosenRoute>
                  <PraktikumRoute>
                    <PraktikumEksporKampus />
                  </PraktikumRoute>
                </DosenRoute>
              }
            />
            <Route
              path="kurikulum"
              element={
                <DosenRoute>
                  <Kurikulum />
                </DosenRoute>
              }
            />
            <Route
              path="kurikulum/:slug"
              element={
                <DosenRoute>
                  <KurikulumDetail />
                </DosenRoute>
              }
            />
            <Route
              path="pengaturan-akun"
              element={
                <PengaturanAkun />
              }
            />
            <Route path="kemahkerja">
              <Route index element={<KemahKerja />} />
              <Route path=":slug" element={<KemahKerjaDetail />}>
                <Route index element={<KemahKerjaKegiatan />} />
                <Route path="kelompok" element={<KemahKerjaKelompok />} />
                <Route path="peserta" element={<KemahKerjaPeserta />} />
                <Route path="penilaian" element={<KemahKerjaPenilaian />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </ErrorProvider>
    </BrowserRouter>
  )
}
