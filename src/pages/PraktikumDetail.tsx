import { useEffect, useState } from 'react'
import { Link, Outlet, useNavigate, useParams } from 'react-router-dom'
import {
  eksporKampusService,
  praktikumService,
  ApiError,
  type DistribusiNilai,
  type Praktikum,
} from '@/services'
import { EksporActions } from '@/components/ujian/EksporActions'
import { DistribusiNilaiRingkas } from '@/components/ekspor/DistribusiNilai'
import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Buttons'
import { Tabs } from '@/components/ui/Tabs'

export default function PraktikumDetail() {
  const { slug } = useParams<{ slug: string }>()

  return <Layout key={slug} slug={slug} />
}

function Layout({ slug }: { slug?: string }) {
  const { isDosen } = useAdminAuth()
  const navigate = useNavigate()
  const [praktikum, setPraktikum] = useState<Praktikum | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [distribusi, setDistribusi] = useState<DistribusiNilai | null>(null)
  const [isLoadingDistribusi, setIsLoadingDistribusi] = useState(true)
  const [errorDistribusi, setErrorDistribusi] = useState<string | null>(null)
  const [distribusiVersion, setDistribusiVersion] = useState(0)

  useEffect(() => {
    if (!slug) return

    let cancelled = false

    praktikumService
      .getBySlug(slug)
      .then((data) => {
        if (cancelled) return
        setPraktikum(data)
      })
      .catch((err) => {
        if (cancelled) return
        // Detail pesan error ditampilkan modal global; di sini cukup state fallback halaman.
        setError(
          err instanceof ApiError && err.status === 404
            ? 'Praktikum tidak ditemukan.'
            : 'Gagal memuat data praktikum.',
        )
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
        setDistribusiVersion((value) => value + 1)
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
    if (!slug) return

    let cancelled = false

    eksporKampusService
      .distribusi(slug)
      .then((data) => {
        if (cancelled) return
        setDistribusi(data)
        setErrorDistribusi(null)
      })
      .catch(() => {
        if (cancelled) return
        setErrorDistribusi('Preview distribusi nilai gagal dimuat.')
      })
      .finally(() => {
        if (!cancelled) setIsLoadingDistribusi(false)
      })

    return () => {
      cancelled = true
    }
  }, [slug, distribusiVersion])

  if (isLoading) {
    return <p className="text-sm text-(--md-sys-color-on-surface-variant)">Memuat...</p>
  }

  if (error || praktikum === null) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-red-500">{error ?? 'Praktikum tidak ditemukan.'}</p>
        <Link to="/praktikum">
          <Button variant="outlined" size="sm">
            ← Kembali ke daftar praktikum
          </Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <Link
          to="/praktikum"
          className="text-xs font-semibold text-(--md-sys-color-primary) hover:underline"
        >
          ← Kembali ke Daftar Praktikum
        </Link>

        <div className="mt-2 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="break-words text-2xl font-bold text-(--md-sys-color-on-surface)">
                {praktikum.label}
              </h1>
              <Badge tone={praktikum.is_active ? 'success' : 'neutral'}>
                {praktikum.is_active ? 'Aktif' : 'Nonaktif'}
              </Badge>
              <EksporActions
                praktikum={praktikum}
                canManage={isDosen}
                onManage={() =>
                  navigate(`/praktikum/${praktikum.slug}/ekspor-kampus`)
                }
              />
            </div>
            <p className="mt-1 text-sm text-(--md-sys-color-on-surface-variant)">
              Semester {praktikum.semester}
            </p>
          </div>

          <div className="w-full lg:w-[26rem] lg:shrink-0">
            <DistribusiNilaiRingkas
              data={distribusi}
              isLoading={isLoadingDistribusi}
              error={errorDistribusi}
              onRefresh={() => {
                setIsLoadingDistribusi(true);
                setErrorDistribusi(null);
                setDistribusiVersion((value) => value + 1);
              }}
            />
          </div>
        </div>
      </div>

      <div>
        <div className="-mx-4 sm:-mx-6">
          <Tabs
            items={[
              { label: 'Harian', to: `/praktikum/${praktikum.slug}`, end: true },
              { label: 'Tugas', to: `/praktikum/${praktikum.slug}/tugas` },
              { label: 'Ujian dan Kuis', to: `/praktikum/${praktikum.slug}/ujian` },
            ]}
          />
        </div>

        <div className="chrome-tab-panel">
          <Outlet context={{ praktikum }} />
        </div>
      </div>
    </div>
  )
}
