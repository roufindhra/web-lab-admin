import { useEffect, useState } from 'react'
import { Link, Outlet, useNavigate, useParams } from 'react-router-dom'
import { praktikumService, ApiError, type Praktikum } from '@/services'
import { EksporNilaiButton } from '@/components/ujian/EksporNilaiButton'
import { EksporKampusButton } from '@/components/ujian/EksporKampusButton'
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to="/praktikum"
            className="text-xs font-semibold text-(--md-sys-color-primary) hover:underline"
          >
            ← Kembali ke Daftar Praktikum
          </Link>

          <div className="mt-2 flex items-center gap-3">
            <h1 className="text-2xl font-bold text-(--md-sys-color-on-surface)">
              {praktikum.label}
            </h1>
            <Badge tone={praktikum.is_active ? 'success' : 'neutral'}>
              {praktikum.is_active ? 'Aktif' : 'Nonaktif'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-(--md-sys-color-on-surface-variant)">
            Semester {praktikum.semester} &middot;{' '}
            <span className="font-mono text-xs">/praktikum/{praktikum.slug}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDosen && (
            <Button
              variant="text"
              size="sm"
              onClick={() => navigate(`/praktikum/${praktikum.slug}/ekspor-kampus`)}
            >
              Pengaturan Ekspor
            </Button>
          )}
          <EksporNilaiButton praktikum={praktikum} />
          <EksporKampusButton slug={praktikum.slug} />
        </div>
      </div>

      <div>
        <div className="-mx-6">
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
