import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { praktikumService } from '@/services'
import { Breadcrumb } from '@/components/ui/Breadcrumb'

export default function PraktikumUjian() {
  const { slug } = useParams<{ slug: string }>()
  const [label, setLabel] = useState<string | null>(null)

  useEffect(() => {
    if (!slug) return

    let cancelled = false

    praktikumService
      .getBySlug(slug)
      .then((praktikum) => {
        if (!cancelled) setLabel(praktikum.label)
      })
      .catch(() => {
        // Label breadcrumb cukup memakai slug bila data gagal dimuat.
      })

    return () => {
      cancelled = true
    }
  }, [slug])

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Praktikum', to: '/praktikum' },
          { label: label ?? slug ?? 'Praktikum', to: `/praktikum/${slug}` },
          { label: 'Penilaian Ujian' },
        ]}
      />

      <div>
        <h1 className="text-2xl font-bold text-(--md-sys-color-on-surface)">
          Penilaian Ujian
        </h1>
        <p className="mt-1 text-sm text-(--md-sys-color-on-surface-variant)">
          Halaman penilaian ujian masih dalam pengembangan.
        </p>
      </div>
    </div>
  )
}
