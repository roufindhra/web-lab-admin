import { Card } from "@/components/ui/Card";

export default function PraktikumTugas() {
  return (
    <Card
      variant="outlined"
      className="flex flex-col items-center gap-2 border-dashed py-14 text-center"
    >
      <p className="text-sm font-semibold text-(--md-sys-color-on-surface)">
        Belum ada tugas
      </p>
      <p className="text-sm text-(--md-sys-color-on-surface-variant)">
        Pengumuman pemberian tugas akan tampil di sini.
      </p>
    </Card>
  );
}
