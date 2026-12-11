import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import {
  MobileCard,
  MobileCardList,
  MobileEmpty,
  MobileField,
} from "@/components/ui/MobileCardList";
import { LABEL_STATUS_PENILAIAN } from "@/utils/ujian";
import type { RekapRow } from "@/services";

interface RekapMahasiswaTableProps {
  rows: RekapRow[];
  search: string;
  isLoading: boolean;
  onSearchChange: (value: string) => void;
}

export function RekapMahasiswaTable({
  rows,
  search,
  isLoading,
  onSearchChange,
}: RekapMahasiswaTableProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-(--md-sys-color-on-surface-variant)">
          {rows.length} mahasiswa
          {isLoading && " · memuat..."}
          {" · nilai kelompok/plug sudah diwarisi"}
        </p>
        <Input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Cari nama, NIM, kelompok, atau plug..."
          containerClassName="w-full sm:w-72"
        />
      </div>

      <div className="hidden md:block">
        <Card variant="outlined" className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-low) text-xs uppercase text-(--md-sys-color-on-surface-variant)">
              <tr>
                <th className="px-4 py-3 font-semibold">NIM</th>
                <th className="px-4 py-3 font-semibold">Nama</th>
                <th className="px-4 py-3 font-semibold">Kelompok</th>
                <th className="px-4 py-3 font-semibold">Plug</th>
                <th className="px-4 py-3 text-center font-semibold">
                  Nilai Akhir
                </th>
                <th className="px-4 py-3 text-center font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--md-sys-color-outline-variant) text-(--md-sys-color-on-surface)">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-xs text-(--md-sys-color-on-surface-variant)"
                  >
                    {isLoading
                      ? "Memuat rekap mahasiswa..."
                      : "Belum ada mahasiswa yang cocok."}
                  </td>
                </tr>
              ) : (
                rows.map((student) => (
                  <tr
                    key={student.id}
                    className="hover:bg-(--md-sys-color-surface-container-high)"
                  >
                    <td className="px-4 py-2.5 font-mono text-xs text-(--md-sys-color-on-surface-variant)">
                      {student.nim}
                    </td>
                    <td className="px-4 py-2.5 font-medium">{student.nama}</td>
                    <td className="px-4 py-2.5 text-(--md-sys-color-on-surface-variant)">
                      {student.kelompok?.trim() || "-"}
                    </td>
                    <td className="px-4 py-2.5 text-(--md-sys-color-on-surface-variant)">
                      {student.plug || "-"}
                    </td>
                    <td className="px-4 py-2.5 text-center font-bold">
                      {student.nilai ?? "-"}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <Badge
                        tone={
                          student.status === "lulus"
                            ? "success"
                            : student.status === "gagal"
                              ? "danger"
                              : "neutral"
                        }
                      >
                        {LABEL_STATUS_PENILAIAN[student.status]}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      </div>

      <MobileCardList>
        {rows.length === 0 ? (
          <MobileEmpty>
            {isLoading
              ? "Memuat rekap mahasiswa..."
              : "Belum ada mahasiswa yang cocok."}
          </MobileEmpty>
        ) : (
          rows.map((student) => (
            <MobileCard key={student.id}>
              <MobileField label="NIM">
                <span className="font-mono text-xs font-normal text-(--md-sys-color-on-surface-variant)">
                  {student.nim}
                </span>
              </MobileField>
              <MobileField label="Nama">{student.nama}</MobileField>
              <MobileField label="Kelompok">
                {student.kelompok?.trim() || "-"}
              </MobileField>
              <MobileField label="Plug">{student.plug || "-"}</MobileField>
              <MobileField label="Nilai Akhir">
                {student.nilai ?? "-"}
              </MobileField>
              <MobileField label="Status">
                <Badge
                  tone={
                    student.status === "lulus"
                      ? "success"
                      : student.status === "gagal"
                        ? "danger"
                        : "neutral"
                  }
                >
                  {LABEL_STATUS_PENILAIAN[student.status]}
                </Badge>
              </MobileField>
            </MobileCard>
          ))
        )}
      </MobileCardList>
    </div>
  );
}
