import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { Button } from '@/components/ui/Buttons'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { EksporKampusBoard, type KartuAgenda } from '@/components/ujian/EksporKampusBoard'
import { DistribusiNilaiLengkap } from '@/components/ekspor/DistribusiNilai'
import {
  eksporKampusService,
  praktikumService,
  type AgendaEkspor,
  type DistribusiNilai,
  type KategoriKampus,
  type MappingAgenda,
  type ModeEkspor,
  type PengaturanEksporKampus,
  type Praktikum,
} from '@/services'
import { getFormErrorMessages } from '@/utils/errors'
import { LABEL_KATEGORI_RESMI, type KategoriResmi } from '@/utils/ujian'

const KATEGORI: KategoriKampus[] = [
  'case_based',
  'project_based',
  'tugas',
  'kuis',
  'ets',
  'eas',
]

const BOBOT_AWAL: Record<KategoriKampus, string> = {
  case_based: '10',
  project_based: '20',
  tugas: '20',
  kuis: '10',
  ets: '20',
  eas: '20',
}

function kartuDariAgenda(
  agenda: AgendaEkspor[],
  mapping: MappingAgenda[],
): KartuAgenda[] {
  return agenda.map((item) => {
    const tersimpan = mapping.find(
      (entry) => entry.tipe === item.tipe && entry.id === item.id,
    )

    return {
      key: item.key,
      tipe: item.tipe,
      id: item.id,
      kode: item.kode,
      label: item.label,
      bobot: item.bobot,
      kategoriSaran: item.kategori_saran,
      jumlahItem: item.jumlah_item,
      plug: item.plug,
      kategori: tersimpan?.kategori ?? null,
      bobotCard: tersimpan?.bobot ?? (item.bobot > 0 ? item.bobot : 1),
    }
  })
}

function bobotDariPengaturan(
  pengaturan: PengaturanEksporKampus,
): Record<KategoriKampus, string> {
  return Object.fromEntries(
    KATEGORI.map((kategori) => [
      kategori,
      String(pengaturan.bobot[kategori] ?? BOBOT_AWAL[kategori]),
    ]),
  ) as Record<KategoriKampus, string>
}

export default function PraktikumEksporKampus() {
  const { slug } = useParams<{ slug: string }>()

  return <Workspace key={slug} slug={slug} />
}

function Workspace({ slug }: { slug?: string }) {
  const [praktikum, setPraktikum] = useState<Praktikum | null>(null)
  const [mode, setMode] = useState<ModeEkspor>('komponen')
  const [bobot, setBobot] =
    useState<Record<KategoriKampus, string>>(BOBOT_AWAL)
  const [kartu, setKartu] = useState<KartuAgenda[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [preview, setPreview] = useState<DistribusiNilai | null>(null)
  const [isLoadingPreview, setIsLoadingPreview] = useState(true)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [previewVersion, setPreviewVersion] = useState(0)
  const previewRef = useRef<DistribusiNilai | null>(null)

  useEffect(() => {
    if (!slug) return

    let cancelled = false

    Promise.all([
      praktikumService.getBySlug(slug),
      eksporKampusService.pengaturan(slug),
    ])
      .then(([praktikumData, pengaturan]) => {
        if (cancelled) return
        setPraktikum(praktikumData)
        setMode(pengaturan.mode)
        setBobot(bobotDariPengaturan(pengaturan))
        setKartu(kartuDariAgenda(pengaturan.agenda, pengaturan.mapping))
      })
      .catch(() => {
        // Error sudah ditampilkan otomatis di modal global.
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [slug])

  useEffect(() => {
    if (!slug) return

    const segarkan = () => {
      if (document.visibilityState === 'visible') {
        setPreviewVersion((value) => value + 1)
      }
    }

    const interval = window.setInterval(segarkan, 12000)
    window.addEventListener('focus', segarkan)
    document.addEventListener('visibilitychange', segarkan)

    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', segarkan)
      document.removeEventListener('visibilitychange', segarkan)
    }
  }, [slug])

  useEffect(() => {
    if (!slug || isLoading) return

    let cancelled = false;

    const timer = window.setTimeout(() => {
      if (previewRef.current === null) setIsLoadingPreview(true);

      const bobotNumerik = Object.fromEntries(
        KATEGORI.map((kategori) => [
          kategori,
          Number(bobot[kategori]) || 0,
        ]),
      ) as Record<KategoriKampus, number>;

      const mapping: MappingAgenda[] = kartu
        .filter((item) => item.kategori !== null)
        .map((item, index) => ({
          tipe: item.tipe,
          id: item.id,
          kategori: item.kategori as KategoriKampus,
          bobot: item.bobotCard,
          urutan: index,
        }));

      eksporKampusService
        .preview(slug, { mode, bobot: bobotNumerik, mapping })
        .then((data) => {
          if (cancelled) return;
          previewRef.current = data;
          setPreview(data);
          setPreviewError(null);
        })
        .catch(() => {
          if (!cancelled) {
            setPreviewError("Preview distribusi nilai gagal dimuat.");
          }
        })
        .finally(() => {
          if (!cancelled) setIsLoadingPreview(false);
        });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [slug, isLoading, mode, bobot, kartu, previewVersion]);

  const totalBobot = useMemo(
    () => KATEGORI.reduce((total, kategori) => total + (Number(bobot[kategori]) || 0), 0),
    [bobot],
  )

  const kartuTerpetakan = kartu.filter((item) => item.kategori !== null)
  const kartuBelumTerpetakan = kartu.length - kartuTerpetakan.length

  const pindahKartu = (key: string, kategori: KategoriKampus | null) => {
    setKartu((current) =>
      current.map((item) =>
        item.key === key ? { ...item, kategori } : item,
      ),
    )
    setSuccess(null)
    setError(null)
  }

  const ubahBobotCard = (key: string, nilai: number) => {
    setKartu((current) =>
      current.map((item) =>
        item.key === key
          ? { ...item, bobotCard: Math.max(0, Math.min(100, nilai)) }
          : item,
      ),
    )
    setSuccess(null)
  }

  const petakanOtomatis = () => {
    setKartu((current) =>
      current.map((item) =>
        item.kategori === null && item.kategoriSaran
          ? { ...item, kategori: item.kategoriSaran }
          : item,
      ),
    )
    setSuccess(null)
    setError(null)
  }

  const kosongkanMapping = () => {
    if (!window.confirm('Kosongkan semua pemetaan card agenda?')) {
      return
    }

    setKartu((current) =>
      current.map((item) => ({ ...item, kategori: null })),
    )
    setSuccess(null)
    setError(null)
  }

  const simpan = async (): Promise<boolean> => {
    if (!slug) return false

    if (Math.abs(totalBobot - 100) > 0.01) {
      setError(`Total bobot kategori harus 100, sekarang ${totalBobot}.`)
      return false
    }

    setIsSaving(true)
    setError(null)
    setSuccess(null)

    try {
      const mapping: MappingAgenda[] = kartuTerpetakan.map((item, index) => ({
        tipe: item.tipe,
        id: item.id,
        kategori: item.kategori as KategoriKampus,
        bobot: item.bobotCard,
        urutan: index,
      }))

      const hasil = await eksporKampusService.simpanPengaturan(slug, {
        mode,
        bobot: Object.fromEntries(
          KATEGORI.map((kategori) => [kategori, Number(bobot[kategori]) || 0]),
        ) as Record<KategoriKampus, number>,
        mapping,
      })

      setMode(hasil.mode)
      setSuccess('Pengaturan ekspor kampus tersimpan.')
      return true
    } catch (err) {
      const messages = getFormErrorMessages(err)
      setError(messages.length > 0 ? messages.join(' ') : null)
      return false
    } finally {
      setIsSaving(false)
    }
  }

  const ekspor = async () => {
    if (!slug) return

    if (mode === 'agenda' && kartuTerpetakan.length === 0) {
      setError('Petakan minimal satu card agenda sebelum ekspor.')
      return
    }

    const tersimpan = await simpan()

    if (!tersimpan) return

    setIsExporting(true)

    try {
      const hasil = await eksporKampusService.unduh(slug)
      const url = URL.createObjectURL(hasil.blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = hasil.filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      const messages = getFormErrorMessages(err)
      if (messages.length > 0) setError(messages.join(' '))
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Praktikum', to: '/praktikum' },
          {
            label: praktikum?.label ?? 'Praktikum',
            to: `/praktikum/${slug}`,
          },
          { label: 'Ekspor Kampus' },
        ]}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold text-(--md-sys-color-on-surface)">
            Ekspor Nilai Kampus
          </h1>
          <p className="mt-1 text-sm text-(--md-sys-color-on-surface-variant)">
            Atur sumber nilai dan bobot sebelum mengunduh format resmi kampus.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Link to={`/praktikum/${slug}`} className="w-full sm:w-auto">
            <Button variant="text" size="sm" className="w-full sm:w-auto">
              Kembali
            </Button>
          </Link>
          <Button
            variant="outlined"
            size="sm"
            onClick={() => void simpan()}
            disabled={isLoading || isSaving}
            className="w-full sm:w-auto"
          >
            {isSaving ? 'Menyimpan...' : 'Simpan'}
          </Button>
          <Button
            variant="filled"
            size="sm"
            onClick={() => void ekspor()}
            disabled={isLoading || isSaving || isExporting}
            className="w-full sm:w-auto"
          >
            {isExporting ? 'Menyiapkan...' : 'Ekspor Sekarang'}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-(--md-sys-color-on-surface-variant)">
          Memuat pengaturan ekspor...
        </p>
      ) : (
        <>
          <Card variant="outlined" className="space-y-4">
            <div>
              <h2 className="text-sm font-bold text-(--md-sys-color-on-surface)">
                Mode Ekspor
              </h2>
              <p className="mt-1 text-xs text-(--md-sys-color-on-surface-variant)">
                Mode komponen memakai Kategori Resmi tiap parameter/komponen.
                Mode agenda memakai card pertemuan, ujian, dan tugas.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant={mode === 'komponen' ? 'filled' : 'outlined'}
                size="sm"
                onClick={() => {
                  setMode('komponen')
                  setSuccess(null)
                  setError(null)
                }}
              >
                Per Komponen
              </Button>
              <Button
                variant={mode === 'agenda' ? 'filled' : 'outlined'}
                size="sm"
                onClick={() => {
                  setMode('agenda')
                  setSuccess(null)
                  setError(null)
                }}
              >
                Per Agenda
              </Button>
            </div>
          </Card>

          <Card variant="outlined" className="space-y-4">
            <div>
              <h2 className="text-sm font-bold text-(--md-sys-color-on-surface)">
                Bobot Kategori
              </h2>
              <p className="mt-1 text-xs text-(--md-sys-color-on-surface-variant)">
                Berlaku untuk kedua mode. Total harus 100.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              {KATEGORI.map((kategori) => (
                <Input
                  key={kategori}
                  label={`${LABEL_KATEGORI_RESMI[kategori as KategoriResmi]} (%)`}
                  type="number"
                  min={0}
                  max={100}
                  value={bobot[kategori]}
                  onChange={(event) => {
                    const nilai = event.target.value
                    setBobot((current) => ({ ...current, [kategori]: nilai }))
                    setSuccess(null)
                  }}
                />
              ))}
            </div>

            <p
              className={`text-xs font-semibold ${
                Math.abs(totalBobot - 100) <= 0.01
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-500'
              }`}
            >
              Total bobot: {totalBobot} / 100
            </p>
          </Card>

          <DistribusiNilaiLengkap
            data={preview}
            isLoading={isLoadingPreview}
            error={previewError}
            title="Preview Distribusi Nilai"
            subtitle="Live mengikuti perubahan mode, bobot, dan pemetaan card yang belum disimpan."
          />

          {mode === 'agenda' ? (
            <Card variant="outlined" className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-(--md-sys-color-on-surface)">
                    Pemetaan Card Agenda
                  </h2>
                  <p className="mt-1 text-xs text-(--md-sys-color-on-surface-variant)">
                    Tarik card pertemuan/ujian/tugas ke salah satu kolom kategori.
                    {` ${kartuTerpetakan.length} card dipetakan, ${kartuBelumTerpetakan} belum.`}
                    {' '}Bobot card bersifat relatif di dalam kolomnya.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="text" size="sm" onClick={petakanOtomatis}>
                    Petakan Otomatis
                  </Button>
                  <Button variant="text" size="sm" onClick={kosongkanMapping}>
                    Kosongkan
                  </Button>
                </div>
              </div>

              {kartu.length === 0 ? (
                <p className="text-sm text-(--md-sys-color-on-surface-variant)">
                  Belum ada pertemuan, ujian, atau tugas di praktikum ini.
                </p>
              ) : (
                <EksporKampusBoard
                  kartu={kartu}
                  bisaUbah={!isSaving}
                  onPindah={pindahKartu}
                  onBobotCard={ubahBobotCard}
                />
              )}
            </Card>
          ) : (
            <Card variant="outlined" className="space-y-2">
              <h2 className="text-sm font-bold text-(--md-sys-color-on-surface)">
                Mode Per Komponen
              </h2>
              <p className="text-xs text-(--md-sys-color-on-surface-variant)">
                Ekspor memakai Kategori Resmi pada setiap parameter pertemuan,
                komponen ujian, dan parameter tugas. Mapping agenda tetap
                disimpan dan tidak dipakai sampai mode agenda dipilih.
              </p>
            </Card>
          )}

          {error && <p className="text-xs text-red-500">{error}</p>}
          {success && (
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {success}
            </p>
          )}
        </>
      )}
    </div>
  )
}
