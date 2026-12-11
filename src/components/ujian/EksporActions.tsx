import { useEffect, useRef, useState } from "react";
import {
  Download,
  FileDown,
  FileSpreadsheet,
  Loader2,
  Settings,
} from "lucide-react";
import type { Praktikum } from "@/services";
import { ActionIconButton } from "@/components/ui/ActionIconButton";
import { Button } from "@/components/ui/Buttons";
import { useEksporPraktikum } from "@/hooks/useEksporPraktikum";
import { cn } from "@/utils/cn";

interface EksporActionsProps {
  praktikum: Praktikum;
  canManage: boolean;
  onManage: () => void;
}

export function EksporActions({
  praktikum,
  canManage,
  onManage,
}: EksporActionsProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const {
    eksporNilai,
    isExportingNilai,
    eksporKampus,
    isExportingKampus,
  } = useEksporPraktikum(praktikum);

  useEffect(() => {
    if (!open) return;

    const tutup = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const tombol = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", tutup);
    document.addEventListener("keydown", tombol);

    return () => {
      document.removeEventListener("mousedown", tutup);
      document.removeEventListener("keydown", tombol);
    };
  }, [open]);

  const jalankan = (aksi: () => void | Promise<void>) => {
    setOpen(false);
    void aksi();
  };

  return (
    <div ref={wrapperRef} className="group relative inline-flex items-center">
      <div
        className={cn(
          "absolute left-full top-1/2 z-20 ml-2 flex -translate-y-1/2 items-center gap-0.5 rounded-full border border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-high) p-1 shadow-lg transition-all duration-200 sm:left-auto sm:right-full sm:mr-2",
          "after:absolute after:-left-2 after:-top-2 after:-bottom-2 after:w-2 after:content-[''] sm:after:left-auto sm:after:-right-2",
          "pointer-events-none translate-x-2 opacity-0",
          "group-hover:pointer-events-auto group-hover:translate-x-0 group-hover:opacity-100",
          "group-focus-within:pointer-events-auto group-focus-within:translate-x-0 group-focus-within:opacity-100",
          open && "pointer-events-auto translate-x-0 opacity-100",
        )}
      >
        <ActionIconButton
          label={
            isExportingNilai ? "Menyiapkan Excel..." : "Ekspor Data Mentah"
          }
          symbol={
            isExportingNilai ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="size-4" />
            )
          }
          disabled={isExportingNilai}
          onClick={() => jalankan(eksporNilai)}
        />
        <ActionIconButton
          label={
            isExportingKampus
              ? "Menyiapkan Format Kampus..."
              : "Ekspor Format Kampus"
          }
          symbol={
            isExportingKampus ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileDown className="size-4" />
            )
          }
          disabled={isExportingKampus}
          onClick={() => jalankan(eksporKampus)}
        />
        {canManage && (
          <ActionIconButton
            label="Pengaturan Ekspor"
            symbol={<Settings className="size-4" />}
            onClick={() => jalankan(onManage)}
          />
        )}
      </div>

      <Button
        variant="outlined"
        size="sm"
        aria-label="Menu ekspor"
        title="Menu ekspor"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="px-2.5"
      >
        <Download className="size-4" />
      </Button>
    </div>
  );
}
