import { useState } from "react";
import { Button } from "@/components/ui/Buttons";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import type {
  DistribusiHuruf,
  DistribusiNilai as DistribusiNilaiData,
} from "@/services";

function formatAngka(value: number | null): string {
  if (value === null || Number.isNaN(value)) return "-";
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(
    value,
  );
}

function Metrik({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-(--md-sys-shape-corner-medium) bg-(--md-sys-color-surface-container-low) px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-(--md-sys-color-on-surface-variant)">
        {label}
      </p>
      <p className="mt-0.5 text-sm font-bold text-(--md-sys-color-on-surface)">
        {value}
      </p>
      {hint && (
        <p className="text-[10px] text-(--md-sys-color-on-surface-variant)">
          {hint}
        </p>
      )}
    </div>
  );
}

function pathKurva(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    return `M ${points[0].x} ${points[0].y}`;
  }

  let d = `M ${points[0].x} ${points[0].y}`;

  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x} ${points[i].y} ${midX} ${midY}`;
  }

  const last = points[points.length - 1];
  d += ` Q ${last.x} ${last.y} ${last.x} ${last.y}`;
  return d;
}

function GrafikHurufMutu({
  items,
  ringkas = false,
}: {
  items: DistribusiHuruf[];
  ringkas?: boolean;
}) {
  const lebar = 300;
  const tinggi = ringkas ? 82 : 102;
  const kiri = 24;
  const kanan = 276;
  const atas = ringkas ? 18 : 22;
  const dasar = ringkas ? 57 : 76;
  const posisiLabel = ringkas ? 74 : 94;
  const maksPersen = Math.max(1, ...items.map((item) => item.persentase));
  const jumlah = items.length;

  const points = items.map((item, index) => {
    const x =
      jumlah > 1
        ? kiri + (index * (kanan - kiri)) / (jumlah - 1)
        : lebar / 2;
    const tinggiTitik =
      (Math.max(0, item.persentase) / maksPersen) * (dasar - atas);

    return { x, y: dasar - tinggiTitik, item };
  });

  const garis = pathKurva(points);
  const area =
    points.length > 0
      ? `${garis} L ${points[points.length - 1].x} ${dasar} L ${points[0].x} ${dasar} Z`
      : "";

  return (
    <svg
      viewBox={`0 0 ${lebar} ${tinggi}`}
      className={
        ringkas
          ? "mx-auto block h-auto w-full max-w-[17rem]"
          : "block h-auto w-full max-w-[18rem]"
      }
      role="img"
      aria-label="Histogram distribusi huruf mutu"
    >
      {[0.25, 0.5, 0.75, 1].map((rasio) => {
        const y = dasar - (dasar - atas) * rasio;
        return (
          <line
            key={rasio}
            x1={kiri}
            x2={kanan}
            y1={y}
            y2={y}
            style={{ stroke: "var(--md-sys-color-outline-variant)" }}
            strokeOpacity={0.3}
            strokeDasharray="2 3"
          />
        );
      })}

      <line
        x1={kiri}
        x2={kanan}
        y1={dasar}
        y2={dasar}
        style={{ stroke: "var(--md-sys-color-outline-variant)" }}
        strokeWidth={1}
      />

      <path
        d={area}
        style={{ fill: "var(--md-sys-color-primary)" }}
        fillOpacity={0.3}
      />
      <path
        d={garis}
        fill="none"
        style={{ stroke: "var(--md-sys-color-primary)" }}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {points.map(({ x, y, item }) => {
        const persen = formatAngka(item.persentase);
        const label = String(item.jumlah);

        return (
          <g key={item.huruf}>
            <title>{`${item.huruf}: ${item.jumlah} mahasiswa (${persen}%)`}</title>

            {item.jumlah > 0 && (
              <line
                x1={x}
                x2={x}
                y1={y}
                y2={dasar}
                style={{ stroke: "var(--md-sys-color-outline-variant)" }}
                strokeOpacity={0.35}
                strokeDasharray="2 3"
              />
            )}

            <circle
              cx={x}
              cy={y}
              r={ringkas ? 2 : 2.5}
              style={{ fill: "var(--md-sys-color-primary)" }}
            />

            <text
              x={x}
              y={Math.max(10, y - 7)}
              textAnchor="middle"
              fontSize={ringkas ? 8.5 : 9}
              fontWeight={600}
              style={{ fill: "var(--md-sys-color-on-surface)" }}
            >
              {label}
            </text>

            <text
              x={x}
              y={posisiLabel}
              textAnchor="middle"
              fontSize={ringkas ? 8.5 : 9.5}
              fontWeight={700}
              style={{ fill: "var(--md-sys-color-on-surface-variant)" }}
            >
              {item.huruf}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function KontenDistribusi({
  data,
  isLoading,
  error,
}: {
  data: DistribusiNilaiData | null;
  isLoading: boolean;
  error: string | null;
}) {
  if (!data) {
    return (
      <p className="text-xs text-(--md-sys-color-on-surface-variant)">
        {error ??
          (isLoading
            ? "Memuat distribusi nilai..."
            : "Belum ada data distribusi nilai.")}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-xs text-red-500">{error}</p>}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-[repeat(5,minmax(0,1fr))_13rem] xl:items-stretch">
        <Metrik
          label="Dinilai"
          value={`${data.dinilai}/${data.total_mahasiswa}`}
          hint={
            data.belum_dinilai > 0
              ? `${data.belum_dinilai} belum dinilai`
              : "Lengkap"
          }
        />
        <Metrik label="Rata-rata" value={formatAngka(data.rata_rata)} />
        <Metrik label="Median" value={formatAngka(data.median)} />
        <Metrik label="Min" value={formatAngka(data.nilai_min)} />
        <Metrik label="Maks" value={formatAngka(data.nilai_maks)} />

        <div className="col-span-2 flex flex-col justify-center sm:col-span-3 xl:col-span-1">
          {data.dinilai === 0 ? (
            <p className="text-xs text-(--md-sys-color-on-surface-variant)">
              Belum ada nilai akhir yang dapat dihitung
              {data.total_mahasiswa > 0
                ? ` (${data.total_mahasiswa} mahasiswa belum dinilai).`
                : "."}
            </p>
          ) : (
            <GrafikHurufMutu items={data.distribusi_huruf} />
          )}
        </div>
      </div>
    </div>
  );
}

interface DistribusiProps {
  data: DistribusiNilaiData | null;
  isLoading: boolean;
  error: string | null;
  onRefresh?: () => void;
}

export function DistribusiNilaiLengkap({
  data,
  isLoading,
  error,
  onRefresh,
  title = "Distribusi Nilai",
  subtitle,
}: DistribusiProps & { title?: string; subtitle?: string }) {
  return (
    <Card variant="outlined" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-(--md-sys-color-on-surface)">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-(--md-sys-color-on-surface-variant)">
              {subtitle}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isLoading && (
            <span className="text-[11px] text-(--md-sys-color-on-surface-variant)">
              Memperbarui...
            </span>
          )}
          {onRefresh && (
            <Button variant="outlined" size="sm" onClick={onRefresh}>
              Muat Ulang
            </Button>
          )}
        </div>
      </div>

      <KontenDistribusi data={data} isLoading={isLoading} error={error} />
    </Card>
  );
}

export function DistribusiNilaiRingkas({
  data,
  isLoading,
  error,
  onRefresh,
}: DistribusiProps) {
  const [detailOpen, setDetailOpen] = useState(false);

  return (
    <>
      <Card variant="outlined" className="space-y-2.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-(--md-sys-color-on-surface)">
                Distribusi Nilai
              </h2>
              {isLoading && (
                <span className="text-[10px] text-(--md-sys-color-on-surface-variant)">
                  Memuat...
                </span>
              )}
            </div>
            <p className="text-[10px] text-(--md-sys-color-on-surface-variant)">
              Berdasarkan aturan ekspor kampus tersimpan
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            {onRefresh && (
              <Button
                variant="text"
                size="sm"
                className="min-h-0 px-2 py-1 text-xs"
                onClick={onRefresh}
                title="Muat ulang distribusi nilai"
                aria-label="Muat ulang distribusi nilai"
              >
                ↻
              </Button>
            )}
            {data && (
              <Button
                variant="text"
                size="sm"
                className="min-h-0 px-2 py-1 text-xs"
                onClick={() => setDetailOpen(true)}
              >
                Lihat Detail
              </Button>
            )}
          </div>
        </div>

        {!data ? (
          <p className="text-xs text-(--md-sys-color-on-surface-variant)">
            {error ??
              (isLoading
                ? "Memuat distribusi nilai..."
                : "Belum ada data distribusi nilai.")}
          </p>
        ) : (
          <>
            {error && <p className="text-xs text-red-500">{error}</p>}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-(--md-sys-color-on-surface-variant)">
              <span>
                Dinilai{" "}
                <strong className="text-(--md-sys-color-on-surface)">
                  {data.dinilai}/{data.total_mahasiswa}
                </strong>
              </span>
              <span>
                Rata-rata{" "}
                <strong className="text-(--md-sys-color-on-surface)">
                  {formatAngka(data.rata_rata)}
                </strong>
              </span>
              <span>
                Rentang{" "}
                <strong className="text-(--md-sys-color-on-surface)">
                  {formatAngka(data.nilai_min)}–{formatAngka(data.nilai_maks)}
                </strong>
              </span>
              {data.belum_dinilai > 0 && (
                <span className="text-amber-600 dark:text-amber-400">
                  {data.belum_dinilai} belum dinilai
                </span>
              )}
            </div>

            {data.dinilai === 0 ? (
              <p className="text-xs text-(--md-sys-color-on-surface-variant)">
                Belum ada nilai akhir yang dapat dihitung.
              </p>
            ) : (
              <GrafikHurufMutu items={data.distribusi_huruf} ringkas />
            )}
          </>
        )}
      </Card>

      {detailOpen && (
        <Dialog
          isOpen
          onClose={() => setDetailOpen(false)}
          title="Distribusi Nilai"
          className="sm:max-w-2xl"
        >
          <div className="space-y-3">
            <p className="text-xs text-(--md-sys-color-on-surface-variant)">
              Dihitung berdasarkan mode, bobot, pemetaan, dan ambang huruf mutu
              yang tersimpan.
            </p>
            <KontenDistribusi
              data={data}
              isLoading={isLoading}
              error={error}
            />
          </div>
        </Dialog>
      )}
    </>
  );
}
