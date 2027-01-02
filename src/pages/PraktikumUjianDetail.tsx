import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ApiError,
  praktikumService,
  ujianService,
  type ApiUjian,
  type ApiUjianTemplate,
  type PerubahanNilai,
  type Praktikum,
  type RekapRow,
  type SheetParams,
  type SheetResponse,
  type UjianInput,
} from '@/services'
import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Buttons'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { UjianFormBuilder } from '@/components/ujian/UjianFormBuilder'
import { KomponenEditorDialog } from '@/components/ujian/KomponenEditorDialog'
import { LogikaPenilaianPanel } from '@/components/ujian/LogikaPenilaianPanel'
import { UjianNilaiTable } from '@/components/ujian/UjianNilaiTable'
import { RekapMahasiswaTable } from '@/components/ujian/RekapMahasiswaTable'
import { UjianFormDialog } from '@/components/ujian/UjianFormDialog'
import { TemplateSimpanDialog } from '@/components/ujian/TemplateSimpanDialog'
import { formatTanggal } from '@/utils/format-date'
import {
  BUILTIN_TEMPLATES,
  LABEL_CAKUPAN,
  LABEL_STATUS_UJIAN,
  LABEL_TIPE_UJIAN,
  totalBobot,
  urutkanKomponenCakupan,
  type CakupanPenilaian,
  type NilaiKomponen,
  type UjianInfo,
  type UjianKomponen,
  type UjianLogika,
  type UjianStatus,
} from '@/utils/ujian'

const STATUS_TONE: Record<UjianStatus, BadgeTone> = {
  draft: 'neutral',
  aktif: 'success',
  selesai: 'info',
}

function simpanRevisiSheet(
  target: Map<string, number>,
  sheet: SheetResponse,
): void {
  for (const section of sheet.sections) {
    for (const row of section.baris) {
      target.set(`${section.cakupan}:${row.key}`, row.revisi ?? 0)
    }
  }
}

type Tab = 'form' | 'nilai' | 'rekap'

interface PilihanTemplate {
  id: string
  nama: string
  komponen: UjianKomponen[]
  logika: UjianLogika
}

export default function PraktikumUjianDetail() {
  const { slug, ujianId } = useParams<{ slug: string; ujianId: string }>()

  return <Workspace key={`${slug}:${ujianId}`} slug={slug} ujianId={ujianId} />
}

function Workspace({ slug, ujianId }: { slug?: string; ujianId?: string }) {
  const { isDosen, ampuPlugs, canAccessPraktikum, canAmpuPlug } = useAdminAuth()

  const examId = ujianId ? Number(ujianId) : NaN

  const [praktikum, setPraktikum] = useState<Praktikum | null>(null)
  const [isLoadingPraktikum, setIsLoadingPraktikum] = useState(true)
  const [exam, setExamState] = useState<ApiUjian | null>(null)
  const examRef = useRef<ApiUjian | null>(null)
  const [isLoadingExam, setIsLoadingExam] = useState(
    () => !Number.isNaN(examId),
  )
  const [tab, setTab] = useState<Tab>('form')

  const [infoOpen, setInfoOpen] = useState(false)
  const [komponenOpen, setKomponenOpen] = useState(false)
  const [editingKomponen, setEditingKomponen] = useState<UjianKomponen | null>(
    null,
  )
  const [templateSimpanOpen, setTemplateSimpanOpen] = useState(false)
  const [templateId, setTemplateId] = useState('')
  const [templates, setTemplates] = useState<ApiUjianTemplate[]>([])

  const [sheet, setSheet] = useState<SheetResponse | null>(null)
  const [isFetchingSheet, setIsFetchingSheet] = useState(true)
  const [sheetParams, setSheetParams] = useState<SheetParams>({
    search: '',
    filters: {},
    sorts: {},
  })
  const [sheetVersion, setSheetVersion] = useState(0)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [pernahSimpan, setPernahSimpan] = useState(false)

  const [rekap, setRekap] = useState<RekapRow[]>([])
  const [rekapSearch, setRekapSearch] = useState('')
  const [isLoadingRekap, setIsLoadingRekap] = useState(true)
  const [rekapVersion, setRekapVersion] = useState(0)

  const paramsRef = useRef(sheetParams)
  const sheetSeq = useRef(0)
  const examSeq = useRef(0)
  const changesRef = useRef(new Map<string, PerubahanNilai>())
  const revisiRef = useRef(new Map<string, number>())
  const saveTimerRef = useRef<number | null>(null)
  const savingRef = useRef(false)
  const saveSeq = useRef(0)

  const setExam = useCallback((value: ApiUjian | null) => {
    examRef.current = value
    setExamState(value)
  }, [])

  useEffect(() => {
    if (!slug) return

    let cancelled = false

    praktikumService
      .getBySlug(slug)
      .then((result) => {
        if (!cancelled) setPraktikum(result)
      })
      .catch(() => {
        // Error sudah ditampilkan otomatis di modal global.
      })
      .finally(() => {
        if (!cancelled) setIsLoadingPraktikum(false)
      })

    return () => {
      cancelled = true
    }
  }, [slug])

  useEffect(() => {
    if (!slug || Number.isNaN(examId)) return

    let cancelled = false

    ujianService
      .get(slug, examId)
      .then((result) => {
        if (!cancelled) setExam(result)
      })
      .catch(() => {
        if (!cancelled) setExam(null)
      })
      .finally(() => {
        if (!cancelled) setIsLoadingExam(false)
      })

    return () => {
      cancelled = true
    }
  }, [slug, examId, setExam])

  useEffect(() => {
    if (!slug) return

    let cancelled = false

    ujianService
      .listTemplates(slug)
      .then((result) => {
        if (!cancelled) setTemplates(result)
      })
      .catch(() => {
        // Error sudah ditampilkan otomatis di modal global.
      })

    return () => {
      cancelled = true
    }
  }, [slug])

  useEffect(() => {
    if (!slug || !exam || Number.isNaN(examId)) return

    let cancelled = false
    const seq = ++sheetSeq.current

    const timer = window.setTimeout(() => {
      ujianService
        .sheet(slug, examId, sheetParams)
        .then((result) => {
          if (cancelled || seq !== sheetSeq.current) return
          simpanRevisiSheet(revisiRef.current, result)
          if (changesRef.current.size === 0 && !savingRef.current) {
            setSheet(result)
          }
        })
        .catch(() => {
          // Error sudah ditampilkan otomatis di modal global.
        })
        .finally(() => {
          if (!cancelled && seq === sheetSeq.current) {
            setIsFetchingSheet(false)
          }
        })
    }, 250)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [slug, exam, examId, sheetParams, sheetVersion])

  useEffect(() => {
    if (!slug || !exam || Number.isNaN(examId)) return

    let cancelled = false

    const timer = window.setTimeout(() => {
      ujianService
        .rekap(slug, examId, rekapSearch)
        .then((result) => {
          if (!cancelled) setRekap(result)
        })
        .catch(() => {
          // Error sudah ditampilkan otomatis di modal global.
        })
        .finally(() => {
          if (!cancelled) setIsLoadingRekap(false)
        })
    }, 250)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [slug, exam, examId, rekapSearch, rekapVersion])

  const ubahParams = useCallback((params: SheetParams) => {
    paramsRef.current = params
    setSheetParams(params)
  }, [])

  const flushNilai = async () => {
    if (!slug || !examRef.current || savingRef.current) return

    const perubahan = [...changesRef.current.values()].map((item) => ({
      ...item,
      revisi: revisiRef.current.get(`${item.cakupan}:${item.entitas}`) ?? 0,
    }))
    if (perubahan.length === 0) return

    changesRef.current.clear()
    savingRef.current = true
    setIsSaving(true)
    setSaveError(null)
    const seq = ++saveSeq.current
    let gagal = false

    try {
      const result = await ujianService.saveNilai(
        slug,
        examRef.current.id,
        perubahan,
        paramsRef.current,
      )

      simpanRevisiSheet(revisiRef.current, result)
      setPernahSimpan(true)

      if (seq === saveSeq.current && changesRef.current.size === 0) {
        setSheet(result)
        setRekapVersion((current) => current + 1)
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        changesRef.current.clear()
        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current)
          saveTimerRef.current = null
        }
        setSaveError(
          'Nilai ujian sudah diubah pengguna lain. Data terbaru dimuat, silakan periksa kembali.',
        )
        setSheetVersion((current) => current + 1)
        setRekapVersion((current) => current + 1)
      } else {
        gagal = true
        for (const item of perubahan) {
          const key = `${item.cakupan}:${item.entitas}:${item.komponen}`
          if (!changesRef.current.has(key)) {
            changesRef.current.set(key, item)
          }
        }
        setSaveError('Gagal menyimpan nilai. Perubahan akan dicoba lagi.')
      }
    } finally {
      savingRef.current = false
      setIsSaving(false)

      if (!gagal && changesRef.current.size > 0) {
        saveTimerRef.current = window.setTimeout(() => {
          saveTimerRef.current = null
          void flushNilai()
        }, 200)
      }
    }
  }

  const handleNilaiChange = (
    cakupan: CakupanPenilaian,
    entitas: string,
    key: string,
    value: NilaiKomponen | '',
  ) => {
    setSheet((current) => {
      if (!current) return current

      return {
        ...current,
        sections: current.sections.map((section) => {
          if (section.cakupan !== cakupan) return section

          return {
            ...section,
            baris: section.baris.map((row) => {
              if (row.key !== entitas) return row

              const nilai = { ...row.nilai }
              if (value === '') delete nilai[key]
              else nilai[key] = value

              return { ...row, nilai }
            }),
          }
        }),
      }
    })

    changesRef.current.set(`${cakupan}:${entitas}:${key}`, {
      cakupan,
      entitas,
      komponen: key,
      nilai: value === '' ? null : value,
      revisi: revisiRef.current.get(`${cakupan}:${entitas}`) ?? 0,
    })

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null
      void flushNilai()
    }, 400)
  }

  useEffect(() => {
    const perubahan = changesRef.current
    const revisiMap = revisiRef.current

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)

      if (slug && examRef.current && perubahan.size > 0) {
        const terkirim = [...perubahan.values()].map((item) => ({
          ...item,
          revisi: revisiMap.get(`${item.cakupan}:${item.entitas}`) ?? 0,
        }))
        void ujianService
          .saveNilai(
            slug,
            examRef.current.id,
            terkirim,
            paramsRef.current,
          )
          .catch(() => {
            // Perubahan terakhir tidak bisa disimpan saat meninggalkan halaman.
          })
      }
    }
  }, [slug])

  useEffect(() => {
    const segarkan = () => {
      if (
        changesRef.current.size === 0 &&
        !savingRef.current &&
        !document.hidden
      ) {
        setSheetVersion((current) => current + 1)
      }
    }

    window.addEventListener('focus', segarkan)
    return () => window.removeEventListener('focus', segarkan)
  }, [])

  const simpanExam = useCallback(
    async (patch: Partial<UjianInput>) => {
      if (!slug || !examRef.current) return

      const current = examRef.current
      const next: ApiUjian = { ...current, ...patch }
      setExam(next)

      const payload: UjianInput = {
        nama: next.nama,
        tipe: next.tipe,
        plug: next.plug,
        tanggal: next.tanggal,
        status: next.status,
        komponen: next.komponen,
        logika: next.logika,
      }

      const seq = ++examSeq.current

      try {
        const updated = await ujianService.update(slug, current.id, payload)

        if (seq === examSeq.current) {
          setExam(updated)
          setSheetVersion((version) => version + 1)
          setRekapVersion((version) => version + 1)
        }
      } catch {
        // Kembalikan state ke data server bila gagal.
        ujianService
          .get(slug, current.id)
          .then((data) => {
            if (seq === examSeq.current) setExam(data)
          })
          .catch(() => {
            // Error sudah ditampilkan otomatis di modal global.
          })
      }
    },
    [slug, setExam],
  )

  const daftarTemplate = useMemo<PilihanTemplate[]>(() => {
    const builtin = BUILTIN_TEMPLATES.map((template) => ({
      id: template.id,
      nama: template.nama,
      komponen: template.komponen,
      logika: template.logika,
    }))

    const custom = templates
      .filter(
        (template) =>
          template.scope === 'global' ||
          template.praktikum_id === exam?.praktikum_id,
      )
      .map((template) => ({
        id: String(template.id),
        nama: template.nama,
        komponen: template.komponen,
        logika: template.logika,
      }))

    return [...builtin, ...custom]
  }, [templates, exam?.praktikum_id])

  if (isLoadingExam) {
    return (
      <p className="text-sm text-(--md-sys-color-on-surface-variant)">
        Memuat ujian...
      </p>
    )
  }

  if (!exam) {
    return (
      <div className="space-y-6">
        <Breadcrumb
          items={[
            { label: 'Praktikum', to: '/praktikum' },
            {
              label: praktikum?.label ?? 'Praktikum',
              to: `/praktikum/${slug}`,
            },
            { label: 'Penilaian Ujian', to: `/praktikum/${slug}/ujian` },
            { label: 'Ujian tidak ditemukan' },
          ]}
        />
        <div className="space-y-3">
          <p className="text-sm text-red-500">
            Ujian tidak ditemukan atau sudah dihapus.
          </p>
          <Link to={`/praktikum/${slug}/ujian`}>
            <Button variant="outlined" size="sm">
              ← Kembali ke daftar ujian
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  const lintasPlug = exam.tipe === 'uts' || exam.tipe === 'uas'
  const canEdit = isDosen
    ? true
    : lintasPlug
      ? canAccessPraktikum(slug)
      : canAmpuPlug(slug, exam.plug ?? undefined)
  const terkunci = exam.status === 'selesai'
  const bolehUbah = canEdit && !terkunci

  const plugsTersedia = lintasPlug
    ? (praktikum?.plugs ?? [])
    : (praktikum?.plugs.filter(
        (jadwal) =>
          isDosen || (ampuPlugs[slug ?? ''] ?? []).includes(jadwal.plug),
      ) ?? [])

  const plugOptions = [
    ...(isDosen || lintasPlug ? [{ value: '', label: 'Semua plug' }] : []),
    ...plugsTersedia.map((jadwal) => ({
      value: jadwal.plug,
      label: jadwal.plug,
    })),
  ]

  const plugAmpuOptions = [
    ...(isDosen ? [{ value: '', label: 'Semua plug' }] : []),
    ...(praktikum?.plugs.filter(
      (jadwal) =>
        isDosen || (ampuPlugs[slug ?? ''] ?? []).includes(jadwal.plug),
    ) ?? []).map((jadwal) => ({
      value: jadwal.plug,
      label: jadwal.plug,
    })),
  ]

  const simpanKomponen = (komponenBaru: UjianKomponen) => {
    const current = examRef.current
    if (!current) return

    const sudahAda = current.komponen.some(
      (item) => item.id === komponenBaru.id,
    )

    void simpanExam({
      komponen: sudahAda
        ? current.komponen.map((item) =>
            item.id === komponenBaru.id ? komponenBaru : item,
          )
        : [...current.komponen, komponenBaru],
    })

    setKomponenOpen(false)
    setEditingKomponen(null)
  }

  const hapusKomponen = (komponen: UjianKomponen) => {
    if (
      !window.confirm(
        `Hapus kolom "${komponen.label}"? Nilai pada kolom ini tidak lagi dihitung.`,
      )
    ) {
      return
    }

    const current = examRef.current
    if (!current) return

    void simpanExam({
      komponen: current.komponen.filter((item) => item.id !== komponen.id),
    })
  }

  const terapkanTemplate = () => {
    const template = daftarTemplate.find((item) => item.id === templateId)
    if (!template) return

    if (
      exam.komponen.length > 0 &&
      !window.confirm(
        'Menerapkan template akan mengganti kolom saat ini. Nilai yang sudah diisi tidak dihapus otomatis. Lanjutkan?',
      )
    ) {
      return
    }

    void simpanExam({
      komponen: template.komponen,
      logika: template.logika,
    })
    setTemplateId('')
    setTab('form')
  }

  const handleInfo = (info: UjianInfo) => {
    setInfoOpen(false)
    void simpanExam(info)
  }

  const handleSimpanTemplate = async ({
    nama,
    scope,
  }: {
    nama: string
    scope: 'global' | 'praktikum'
  }) => {
    if (!slug) return

    const template = await ujianService.createTemplate(slug, {
      nama,
      scope,
      komponen: exam.komponen,
      logika: exam.logika,
    })

    setTemplates((current) => [template, ...current])
    setTemplateSimpanOpen(false)
  }

  const handleSimpanLogika = (logika: UjianLogika) => {
    void simpanExam({ logika })
  }

  const handleReorder = (
    cakupan: CakupanPenilaian,
    urutan: UjianKomponen[],
  ) => {
    const current = examRef.current
    if (!current) return

    void simpanExam({
      komponen: urutkanKomponenCakupan(
        current.komponen,
        cakupan,
        urutan,
      ),
    })
  }

  const bobot = totalBobot(exam.komponen)
  const cakupanTersedia = (['individu', 'kelompok', 'plug'] as const)
    .map((cakupan) => ({
      cakupan,
      jumlah: exam.komponen.filter((item) => item.cakupan === cakupan).length,
    }))
    .filter((item) => item.jumlah > 0)

  const contoh = rekap[0]
    ? {
        nama: rekap[0].nama,
        nilai: rekap[0].nilai,
        status: rekap[0].status,
      }
    : null

  const tabClass = (active: boolean) =>
    `-mb-px shrink-0 whitespace-nowrap border-b-2 px-4 py-2 text-sm font-semibold transition-colors ${
      active
        ? 'border-(--md-sys-color-primary) text-(--md-sys-color-primary)'
        : 'border-transparent text-(--md-sys-color-on-surface-variant) hover:text-(--md-sys-color-on-surface)'
    }`

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Praktikum', to: '/praktikum' },
          {
            label: praktikum?.label ?? 'Praktikum',
            to: `/praktikum/${slug}`,
          },
          { label: 'Penilaian Ujian', to: `/praktikum/${slug}/ujian` },
          { label: exam.nama },
        ]}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="break-words text-2xl font-bold text-(--md-sys-color-on-surface)">
              {exam.nama}
            </h1>
            <Badge tone={STATUS_TONE[exam.status]}>
              {LABEL_STATUS_UJIAN[exam.status]}
            </Badge>
            {isSaving && (
              <span className="text-[11px] text-(--md-sys-color-on-surface-variant)">
                Menyimpan nilai...
              </span>
            )}
            {!isSaving && saveError === null && pernahSimpan && (
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                Tersimpan otomatis
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="info">{LABEL_TIPE_UJIAN[exam.tipe]}</Badge>
            <Badge tone="neutral">
              {exam.plug ? `Plug ${exam.plug}` : 'Semua plug'}
            </Badge>
            {exam.tanggal && (
              <Badge tone="neutral">{formatTanggal(exam.tanggal)}</Badge>
            )}
            <Badge tone={bobot === 100 ? 'success' : 'warning'}>
              Bobot {bobot}%
            </Badge>
            {cakupanTersedia.map((item) => (
              <Badge
                key={item.cakupan}
                tone={
                  item.cakupan === 'kelompok'
                    ? 'warning'
                    : item.cakupan === 'plug'
                      ? 'info'
                      : 'neutral'
                }
              >
                {LABEL_CAKUPAN[item.cakupan]} {item.jumlah}
              </Badge>
            ))}
            {isLoadingPraktikum && (
              <span className="text-xs text-(--md-sys-color-on-surface-variant)">
                Memuat data praktikum...
              </span>
            )}
          </div>
        </div>

        <Button
          variant="outlined"
          size="sm"
          onClick={() => setInfoOpen(true)}
          disabled={!bolehUbah}
          className="w-full sm:w-auto"
          title={bolehUbah ? undefined : 'Anda tidak dapat mengubah ujian ini'}
        >
          Edit Info
        </Button>
      </div>

      {saveError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
          <span>{saveError}</span>
          <Button
            variant="outlined"
            size="sm"
            onClick={() => void flushNilai()}
          >
            Coba Lagi
          </Button>
        </div>
      )}

      {terkunci && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
          <span>
            Ujian sudah ditandai selesai. Susunan kolom dan nilai dikunci.
          </span>
          {isDosen && (
            <Button
              variant="outlined"
              size="sm"
              onClick={() => void simpanExam({ status: 'aktif' })}
              className="w-full sm:w-auto"
            >
              Buka Kembali
            </Button>
          )}
        </div>
      )}

      {!canEdit && (
        <p className="text-xs text-(--md-sys-color-on-surface-variant)">
          Anda tidak memiliki akses edit untuk ujian ini.
        </p>
      )}

      <div className="flex flex-wrap gap-1 border-b border-(--md-sys-color-outline-variant)">
        <button
          type="button"
          className={tabClass(tab === 'form')}
          onClick={() => setTab('form')}
        >
          Susun Form
        </button>
        <button
          type="button"
          className={tabClass(tab === 'nilai')}
          onClick={() => setTab('nilai')}
        >
          Isi Nilai
        </button>
        <button
          type="button"
          className={tabClass(tab === 'rekap')}
          onClick={() => setTab('rekap')}
        >
          Rekap Mahasiswa
        </button>
      </div>

      {tab === 'form' ? (
        <div className="space-y-4">
          <Card
            variant="outlined"
            className="flex flex-col items-stretch gap-2 p-3 sm:flex-row sm:flex-wrap sm:items-end"
          >
            <Select
              label="Terapkan template"
              value={templateId}
              onValueChange={setTemplateId}
              disabled={!bolehUbah}
              containerClassName="w-full sm:w-64"
              options={[
                { value: '', label: 'Pilih template...' },
                ...daftarTemplate.map((template) => ({
                  value: template.id,
                  label: template.nama,
                })),
              ]}
            />
            <Button
              variant="outlined"
              size="sm"
              onClick={terapkanTemplate}
              disabled={!bolehUbah || templateId === ''}
              className="w-full sm:w-auto"
            >
              Terapkan
            </Button>
            <Button
              variant="text"
              size="sm"
              onClick={() => setTemplateSimpanOpen(true)}
              disabled={!canEdit || exam.komponen.length === 0}
              className="w-full sm:w-auto"
            >
              Simpan sebagai Template
            </Button>
          </Card>

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            <UjianFormBuilder
              komponen={exam.komponen}
              bisaUbah={bolehUbah}
              onChange={(komponen) => void simpanExam({ komponen })}
              onAdd={() => {
                setEditingKomponen(null)
                setKomponenOpen(true)
              }}
              onEdit={(komponen) => {
                setEditingKomponen(komponen)
                setKomponenOpen(true)
              }}
              onDelete={hapusKomponen}
            />

            <LogikaPenilaianPanel
              komponen={exam.komponen}
              logika={exam.logika}
              bisaUbah={bolehUbah}
              onChange={handleSimpanLogika}
              contoh={contoh}
            />
          </div>
        </div>
      ) : tab === 'nilai' ? (
        <UjianNilaiTable
          sections={sheet?.sections ?? []}
          params={sheetParams}
          isLoading={isFetchingSheet}
          bisaIsi={bolehUbah}
          bisaUbah={bolehUbah}
          onParamsChange={ubahParams}
          onNilaiChange={handleNilaiChange}
          onReorder={handleReorder}
        />
      ) : (
        <RekapMahasiswaTable
          rows={rekap}
          search={rekapSearch}
          isLoading={isLoadingRekap}
          onSearchChange={setRekapSearch}
        />
      )}

      {infoOpen && (
        <UjianFormDialog
          ujian={exam}
          plugOptions={plugOptions}
          plugAmpuOptions={plugAmpuOptions}
          isDosen={isDosen}
          lintasPlug
          onClose={() => setInfoOpen(false)}
          onSubmit={handleInfo}
        />
      )}

      {komponenOpen && (
        <KomponenEditorDialog
          komponen={editingKomponen}
          komponenLain={exam.komponen.filter(
            (item) => item.id !== editingKomponen?.id,
          )}
          tipeUjian={exam.tipe}
          onClose={() => {
            setKomponenOpen(false)
            setEditingKomponen(null)
          }}
          onSubmit={simpanKomponen}
        />
      )}

      {templateSimpanOpen && (
        <TemplateSimpanDialog
          defaultNama={`${exam.nama} - template`}
          bolehGlobal={isDosen}
          onClose={() => setTemplateSimpanOpen(false)}
          onSubmit={(input) => void handleSimpanTemplate(input)}
        />
      )}
    </div>
  )
}
