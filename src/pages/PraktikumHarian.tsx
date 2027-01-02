import { useCallback, useEffect, useState } from 'react'
import {
  praktikumService,
  type AssignMahasiswa,
  type Pertemuan,
} from '@/services'
import { getFormErrorMessages } from '@/utils/errors'
import PenilaianSection from '@/components/PenilaianSection'
import NilaiSidePanel from '@/components/NilaiSidePanel'
import KelompokModal from '@/components/KelompokModal'
import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { usePraktikumOutlet } from '@/hooks/usePraktikumOutlet'
import { Button } from '@/components/ui/Buttons'
import { Card } from '@/components/ui/Card'
import { Collapsible } from '@/components/ui/Collapsible'
import { ChevronDown } from 'lucide-react'
import {
  MobileCard,
  MobileCardList,
  MobileField,
} from '@/components/ui/MobileCardList'
import { MobileSortBar } from '@/components/ui/MobileSortBar'
import { SortSummary } from '@/components/ui/SortSummary'
import { SortableTh } from '@/components/ui/SortableTh'
import { useTableSort } from '@/hooks/useTableSort'
import { sortRows } from '@/utils/tableSort'

export default function PraktikumHarian() {
  const { praktikum } = usePraktikumOutlet()
  const { canAmpuPlug } = useAdminAuth()

  const [pertemuan, setPertemuan] = useState<Pertemuan[]>([])
  const [error, setError] = useState<string | null>(null)

  const [expandedPlug, setExpandedPlug] = useState<string | null>(null)
  const [mahasiswa, setMahasiswa] = useState<AssignMahasiswa[]>([])
  const [isLoadingMahasiswa, setIsLoadingMahasiswa] = useState(false)
  const [mahasiswaError, setMahasiswaError] = useState<string | null>(null)

  const [panelPlug, setPanelPlug] = useState<string | null>(null)
  const [kelompokPlug, setKelompokPlug] = useState<string | null>(null)
  const { sorts, toggleSort, removeSort, resetSort } = useTableSort([
    { column: 'kelompok', direction: 'asc' },
    { column: 'nim', direction: 'asc' },
  ])

  const sortedMahasiswa = sortRows(
    mahasiswa,
    sorts,
    (student, column) => {
      if (column === 'nim') return student.nim
      if (column === 'nama') return student.nama
      if (column === 'kelompok') return student.kelompok?.trim() || null
      if (column.startsWith('skor:')) {
        return student.skor?.[column.slice(5)] ?? null
      }

      return null
    },
  )

  const loadPertemuan = useCallback(() => {
    setError(null)

    praktikumService
      .listPertemuan(praktikum.slug)
      .then(setPertemuan)
      .catch(() => {
        // Error sudah ditampilkan otomatis di modal global.
        setError('Gagal memuat rule penilaian.')
      })
  }, [praktikum.slug])

  useEffect(() => {
    let cancelled = false

    praktikumService
      .listPertemuan(praktikum.slug)
      .then((data) => {
        if (cancelled) return
        setPertemuan(data)
        setError(null)
      })
      .catch(() => {
        if (cancelled) return
        // Error sudah ditampilkan otomatis di modal global.
        setError('Gagal memuat rule penilaian.')
      })

    return () => {
      cancelled = true
    }
  }, [praktikum.slug])

  const loadMahasiswa = (plugName: string) => {
    setIsLoadingMahasiswa(true)
    setMahasiswaError(null)

    praktikumService
      .listMahasiswa(praktikum.slug, plugName, true)
      .then((students) => setMahasiswa(students))
      .catch((err) => {
        // Error validasi (422) tampil inline; error lain ditangani modal global.
        const messages = getFormErrorMessages(err)
        setMahasiswaError(messages.length > 0 ? messages.join(' ') : null)
      })
      .finally(() => setIsLoadingMahasiswa(false))
  }

  const togglePlug = (plugName: string) => {
    if (expandedPlug === plugName) {
      setExpandedPlug(null)
      setMahasiswa([])
      setMahasiswaError(null)
      return
    }

    setExpandedPlug(plugName)
    loadMahasiswa(plugName)
  }

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-red-500">{error}</p>}

      <PenilaianSection
        slug={praktikum.slug}
        pertemuan={pertemuan}
        onChanged={loadPertemuan}
      />

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-(--md-sys-color-on-surface)">
          Plug &amp; Jadwal
        </h2>

        {praktikum.plugs.length === 0 ? (
          <p className="text-sm text-(--md-sys-color-on-surface-variant)">
            Belum ada plug untuk praktikum ini.
          </p>
        ) : (
          <div className="space-y-3">
            {praktikum.plugs.map((jadwal) => (
              <Card key={jadwal.id} variant="outlined" className="p-0 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <span className="font-semibold text-(--md-sys-color-on-surface)">
                      {jadwal.plug}
                    </span>
                    <span className="ml-3 text-sm text-(--md-sys-color-on-surface-variant)">
                      {jadwal.hari}, {jadwal.jam_mulai}&ndash;{jadwal.jam_selesai}
                    </span>
                  </div>

                  <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
                    <Button
                      variant="outlined"
                      size="sm"
                      onClick={() => setKelompokPlug(jadwal.plug)}
                      disabled={!canAmpuPlug(praktikum.slug, jadwal.plug)}
                      title={canAmpuPlug(praktikum.slug, jadwal.plug) ? undefined : 'Di luar plug ampuan Anda'}
                    >
                      Pengaturan Kelompok
                    </Button>
                    <Button
                      variant="outlined"
                      size="sm"
                      onClick={() => setPanelPlug(jadwal.plug)}
                      disabled={!canAmpuPlug(praktikum.slug, jadwal.plug)}
                      title={canAmpuPlug(praktikum.slug, jadwal.plug) ? undefined : 'Di luar plug ampuan Anda'}
                    >
                      Input Nilai
                    </Button>
                    <Button
                      variant="outlined"
                      size="sm"
                      onClick={() => togglePlug(jadwal.plug)}
                    >
                      {expandedPlug === jadwal.plug ? 'Sembunyikan' : 'Lihat'} Mahasiswa
                      {jadwal.mahasiswa_count ? ` (${jadwal.mahasiswa_count})` : ''}
                      <ChevronDown
                        className={`size-3.5 transition-transform duration-200 ${
                          expandedPlug === jadwal.plug ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                </div>

                <Collapsible open={expandedPlug === jadwal.plug}>
                  <div className="border-t border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-low) p-4">
                    {isLoadingMahasiswa ? (
                      <p className="py-4 text-center text-xs text-(--md-sys-color-on-surface-variant)">
                        Memuat daftar mahasiswa...
                      </p>
                    ) : mahasiswaError ? (
                      <p className="py-2 text-xs text-red-500">{mahasiswaError}</p>
                    ) : mahasiswa.length === 0 ? (
                      <p className="py-4 text-center text-xs text-(--md-sys-color-on-surface-variant)">
                        Belum ada mahasiswa di plug ini.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        <SortSummary
                          sorts={sorts}
                          onRemove={removeSort}
                          onReset={resetSort}
                          labels={{
                            nim: 'NIM',
                            nama: 'Nama',
                            kelompok: 'Kelompok',
                            ...Object.fromEntries(
                              pertemuan.map((p) => [
                                `skor:${p.id}`,
                                `M:${p.nomor}`,
                              ]),
                            ),
                          }}
                        />
                        <div className="hidden md:block">
                          <Card variant="outlined" className="p-0 overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead className="border-b border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container) text-xs uppercase text-(--md-sys-color-on-surface-variant)">
                              <tr>
                                <SortableTh
                                  label="Kelompok"
                                  column="kelompok"
                                  sorts={sorts}
                                  onSort={toggleSort}
                                  className="px-3 py-2"
                                  align="center"
                                />
                                <SortableTh
                                  label="NIM"
                                  column="nim"
                                  sorts={sorts}
                                  onSort={toggleSort}
                                  className="px-3 py-2"
                                  align="center"
                                />
                                <SortableTh
                                  label="Nama"
                                  column="nama"
                                  sorts={sorts}
                                  onSort={toggleSort}
                                  className="px-3 py-2"
                                />
                                {pertemuan.map((p) => (
                                  <SortableTh
                                    key={p.id}
                                    label={`M:${p.nomor}`}
                                    column={`skor:${p.id}`}
                                    sorts={sorts}
                                    onSort={toggleSort}
                                    className="whitespace-nowrap px-3 py-2"
                                    align="center"
                                  />
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-(--md-sys-color-outline-variant) text-(--md-sys-color-on-surface)">
                              {sortedMahasiswa.map((m) => (
                                <tr key={m.id} className="hover:bg-(--md-sys-color-surface-container-high) transition-colors">
                                  <td className="px-3 py-2 text-center text-(--md-sys-color-on-surface-variant)">
                                    {m.kelompok?.trim() || '-'}
                                  </td>
                                  <td className="px-3 py-2 text-center font-mono text-(--md-sys-color-on-surface-variant)">{m.nim}</td>
                                  <td className="whitespace-nowrap px-3 py-2 font-medium">{m.nama}</td>
                                  {pertemuan.map((p) => (
                                    <td key={p.id} className="px-3 py-2 text-center text-(--md-sys-color-on-surface-variant)">
                                      {m.skor?.[String(p.id)] ?? '-'}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          </Card>
                        </div>

                        <MobileSortBar
                          options={[
                            { value: 'kelompok', label: 'Kelompok' },
                            { value: 'nim', label: 'NIM' },
                            { value: 'nama', label: 'Nama' },
                            ...pertemuan.map((p) => ({
                              value: `skor:${p.id}`,
                              label: `M${p.nomor}`,
                            })),
                          ]}
                          sorts={sorts}
                          onSort={toggleSort}
                          onReset={resetSort}
                        />

                        <MobileCardList>
                          {sortedMahasiswa.map((m) => (
                            <MobileCard key={m.id}>
                              <MobileField label="Nama">{m.nama}</MobileField>
                              <MobileField label="NIM">
                                <span className="font-mono text-(--md-sys-color-on-surface-variant)">
                                  {m.nim}
                                </span>
                              </MobileField>
                              <MobileField label="Kelompok">
                                {m.kelompok?.trim() || '-'}
                              </MobileField>
                              {pertemuan.map((p) => (
                                <MobileField key={p.id} label={`M:${p.nomor}`}>
                                  {m.skor?.[String(p.id)] ?? '-'}
                                </MobileField>
                              ))}
                            </MobileCard>
                          ))}
                        </MobileCardList>
                      </div>
                    )}
                  </div>
                </Collapsible>
              </Card>
            ))}
          </div>
        )}
      </div>

      {panelPlug !== null && (
        <NilaiSidePanel
          key={panelPlug}
          praktikum={{ id: praktikum.id, slug: praktikum.slug, label: praktikum.label }}
          plug={panelPlug}
          canEdit={canAmpuPlug(praktikum.slug, panelPlug)}
          pertemuan={pertemuan}
          onClose={() => setPanelPlug(null)}
          onSaved={() => {
            if (expandedPlug === panelPlug) {
              loadMahasiswa(panelPlug)
            }
          }}
        />
      )}

      {kelompokPlug !== null && (
        <KelompokModal
          key={kelompokPlug}
          slug={praktikum.slug}
          label={praktikum.label}
          plug={kelompokPlug}
          onClose={() => setKelompokPlug(null)}
          onSaved={() => {
            if (expandedPlug === kelompokPlug) {
              loadMahasiswa(kelompokPlug)
            }
          }}
        />
      )}
    </div>
  )
}
