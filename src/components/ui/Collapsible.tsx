import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/utils/cn";

interface CollapsibleProps {
  open: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * Animasi buka/tutup berbasis CSS grid (`0fr` ↔ `1fr`).
 * Konten tetap ter-mount selama animasi tutup, lalu dilepas setelah selesai
 * supaya tabel/list besar tidak membebani DOM saat tertutup.
 */
export function Collapsible({ open, children, className }: CollapsibleProps) {
  const [mounted, setMounted] = useState(open);
  const [expanded, setExpanded] = useState(open);

  useEffect(() => {
    let frame1 = 0;
    let frame2 = 0;
    let timer = 0;

    if (open) {
      frame1 = window.requestAnimationFrame(() => {
        setMounted(true);
        frame2 = window.requestAnimationFrame(() => setExpanded(true));
      });
    } else {
      frame1 = window.requestAnimationFrame(() => setExpanded(false));
      timer = window.setTimeout(() => setMounted(false), 300);
    }

    return () => {
      window.cancelAnimationFrame(frame1);
      window.cancelAnimationFrame(frame2);
      window.clearTimeout(timer);
    };
  }, [open]);

  return (
    <div
      aria-hidden={!open}
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
        expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        className,
      )}
    >
      <div className="min-h-0 overflow-hidden">{mounted ? children : null}</div>
    </div>
  );
}
