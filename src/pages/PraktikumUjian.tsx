import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  praktikumService,
  ujianService,
  type ApiUjian,
  type Praktikum,
  type UjianInput,
} from '@/services'
import { useAdminAuth } from '@/contexts/AdminAuthContext'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Buttons'
import { Card } from '@/components/ui/Card'
import { ActionIconButton } from '@/components/ui/ActionIconButton'
import { UjianFormDialog } from '@/components/ujian/UjianFormDialog'
import { formatTanggal } from '@/utils/format-date'
import { getFormErrorMessages } from '@/utils/errors'
import {
  DEFAULT_LOGIKA,
  LABEL_CAKUPAN,
  LABEL_STATUS_UJIAN,
  LABEL_TIPE_UJIAN,
  totalBobot,
  type UjianInfo,
  type UjianStatus,
} from '@/utils/ujian'

const STATUS_TONE: Record<UjianStatus, BadgeTone> = {
  draft: 'neutral',
  aktif: 'success',
  selesai: 'info',
}

export default function PraktikumUjian() {
  const { slug } = useParams<{ slug: string }>()

  return <DaftarUjian key={slug} slug={slug} />
}

function DaftarUjian({ slug }: { slug?: string }) {
  const navigate = useNavigate()
  const { isDosen, ampuPlugs } = useAdminAuth()

  const [praktikum, setPraktikum] = useState<Praktikum | null>(null)
  const [ujianList, setUjianList] = useState<ApiUjian[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<ApiUjian | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (!slug) return

    let cancelled = false

    Promise.all([
      praktikumService.getBySlug(slug),
      ujianService.list(slug),
    ])
      .then(([praktikumData, daftarUjian]) => {
        if (cancelled) return
        setPraktikum(praktikumData)
        setUjianList(daftarUjian)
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

  const plugsTersedia =
    praktikum?.plugs.filter(
      (jadwal) =>
        isDosen || (ampuPlugs[slug ?? ''] ?? []).includes(jadwal.plug),
    ) ?? []

  const plugOptions = [
    { value: '', label: 'Semua plug' },
    ...(praktikum?.plugs ?? []).map((jadwal) => ({
      value: jadwal.plug,
      label: jadwal.plug,
    })),
  ]

  const plugAmpuOptions = [
    ...(isDosen ? [{ value: '', label: 'Semua plug' }] : []),
    ...plugsTersedia.map((jadwal) => ({
      value: jadwal.plug,
      label: jadwal.plug,
    })),
  ]

  const bisaBuat = isDosen || plugsTersedia.length > 0

  const bukaTambah = () => {
    setEditing(null)
    setFormError(null)
    setDialogOpen(true)
  }

  const bukaEdit = (ujian: ApiUjian) => {
    setEditing(ujian)
    setFormError(null)
    setDialogOpen(true)
  }

  const handleSubmit = async (info: UjianInfo) => {
    if (!slug) return

    try {
      if (editing) {
        const payload: UjianInput = {
          ...info,
          komponen: editing.komponen,
          logika: editing.logika,
        };
        const diperbarui = await ujianService.update(
          slug,
          editing.id,
          payload,
        );
        setUjianList((current) =>
          current.map((item) =>
            item.id === diperbarui.id ? diperbarui : item,
          ),
        );
      } else {
        const baru = await ujianService.create(slug, {
          ...info,
          komponen: [],
          logika: { ...DEFAULT_LOGIKA },
        });
        setUjianList((current) => [baru, ...current]);
        navigate(`/praktikum/${slug}/ujian/${baru.id}`);
      }

      setEditing(null);
      setFormError(null);
      setDialogOpen(false);
    } catch (err) {
      const messages = getFormErrorMessages(err);
      if (messages.length > 0) setFormError(messages.join(' '));
    }
  }

  const handleDelete = async (ujian: ApiUjian) => {
    if (!slug) return;

    if (
      !window.confirm(
        `Hapus ujian "${ujian.nama}"? Seluruh nilai ujian ini juga akan terhapus.`,
      )
    ) {
      return
    }

    try {
      await ujianService.destroy(slug, ujian.id);
      setUjianList((current) =>
        current.filter((item) => item.id !== ujian.id),
      );
    } catch {
      // Error sudah ditampilkan otomatis di modal global.
    }
  }

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Praktikum', to: '/praktikum' },
          {
            label: praktikum?.label ?? slug ?? 'Praktikum',
            to: `/praktikum/${slug}`,
          },
          { label: 'Penilaian Ujian' },
        ]}
      />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-(--md-sys-color-on-surface)">
            Penilaian Ujian
          </h1>
          <p className="mt-1 text-sm text-(--md-sys-color-on-surface-variant)">
            Susun kolom penilaian dan isi nilai ujian per mahasiswa.
          </p>
        </div>
        <Button
          variant="filled"
          onClick={bukaTambah}
          disabled={!bisaBuat}
          title={
            bisaBuat
              ? undefined
              : 'Anda belum mengampu plug mana pun di praktikum ini'
          }
        >
          + Ujian Baru
        </Button>
      </div>

      {isLoading ? (
        <p className="text-sm text-(--md-sys-color-on-surface-variant)">
          Memuat...
        </p>
      ) : ujianList.length === 0 ? (
        <Card
          variant="outlined"
          className="flex flex-col items-center gap-3 border-dashed py-12 text-center"
        >
          <p className="text-sm text-(--md-sys-color-on-surface-variant)">
            Belum ada ujian untuk praktikum ini.
          </p>
          <Button variant="outlined" size="sm" onClick={bukaTambah} disabled={!bisaBuat}>
            + Buat Ujian Pertama
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {ujianList.map((ujian) => {
            const bobot = totalBobot(ujian.komponen)
            const bolehKelolaUjian = isDosen || ujian.status !== 'selesai'
            const cakupan = (['individu', 'kelompok', 'plug'] as const)
              .map((jenis) => ({
                jenis,
                jumlah: ujian.komponen.filter(
                  (item) => item.cakupan === jenis,
                ).length,
              }))
              .filter((item) => item.jumlah > 0)

            return (
              <Card
                key={ujian.id}
                variant="outlined"
                className="flex h-full flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/praktikum/${slug}/ujian/${ujian.id}`}
                    className="font-semibold text-(--md-sys-color-on-surface) hover:text-(--md-sys-color-primary) hover:underline"
                  >
                    {ujian.nama}
                  </Link>
                  <Badge tone={STATUS_TONE[ujian.status]}>
                    {LABEL_STATUS_UJIAN[ujian.status]}
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="info">{LABEL_TIPE_UJIAN[ujian.tipe]}</Badge>
                  <Badge tone="neutral">
                    {ujian.plug ? `Plug ${ujian.plug}` : 'Semua plug'}
                  </Badge>
                  {ujian.tanggal && (
                    <Badge tone="neutral">{formatTanggal(ujian.tanggal)}</Badge>
                  )}
                </div>

                <div className="text-xs text-(--md-sys-color-on-surface-variant)">
                  <p>
                    {ujian.komponen.length} kolom penilaian &middot; total bobot{' '}
                    {bobot}%
                  </p>
                  {cakupan.length > 0 && (
                    <p>
                      {cakupan
                        .map(
                          (item) =>
                            `${item.jumlah} ${LABEL_CAKUPAN[item.jenis].toLowerCase()}`,
                        )
                        .join(' · ')}
                    </p>
                  )}
                  {ujian.komponen.length > 0 && bobot !== 100 && (
                    <p className="mt-1 text-amber-600 dark:text-amber-400">
                      Bobot belum 100%.
                    </p>
                  )}
                </div>

                <div className="mt-auto flex justify-end gap-1 border-t border-(--md-sys-color-outline-variant) pt-2">
                  <ActionIconButton
                    symbol="✎"
                    label={`Edit info ${ujian.nama}`}
                    onClick={() => bukaEdit(ujian)}
                    disabled={!bolehKelolaUjian}
                    title={
                      bolehKelolaUjian
                        ? undefined
                        : 'Ujian selesai hanya dapat diubah dosen'
                    }
                  />
                  <ActionIconButton
                    symbol="🗑"
                    label={`Hapus ${ujian.nama}`}
                    tone="danger"
                    onClick={() => handleDelete(ujian)}
                    disabled={!bolehKelolaUjian}
                    title={
                      bolehKelolaUjian
                        ? undefined
                        : 'Ujian selesai hanya dapat diubah dosen'
                    }
                  />
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {dialogOpen && (
        <UjianFormDialog
          ujian={editing}
          plugOptions={plugOptions}
          plugAmpuOptions={plugAmpuOptions}
          isDosen={isDosen}
          lintasPlug={editing !== null}
          error={formError}
          onClose={() => {
            setDialogOpen(false)
            setEditing(null)
            setFormError(null)
          }}
          onSubmit={(info) => void handleSubmit(info)}
        />
      )}
    </div>
  )
}
