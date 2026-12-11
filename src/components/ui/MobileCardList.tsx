import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

/**
 * Primitif tampilan data berbentuk kartu untuk layar kecil.
 * Dipakai berdampingan dengan tabel yang disembunyikan di bawah breakpoint `md`.
 * Tidak menyimpan state sendiri supaya handler/aksi tetap sama dengan tabel.
 */
export function MobileCardList({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("space-y-3 md:hidden", className)}>{children}</div>;
}

export function MobileCard({
  children,
  className,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={cn(
        "rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface) p-4 text-sm text-(--md-sys-color-on-surface)",
        onClick && "cursor-pointer",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function MobileField({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-3 py-1 text-sm",
        className,
      )}
    >
      <span className="shrink-0 text-xs font-medium text-(--md-sys-color-on-surface-variant)">
        {label}
      </span>
      <div className="min-w-0 break-words text-right font-medium text-(--md-sys-color-on-surface)">
        {children}
      </div>
    </div>
  );
}

export function MobileActions({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mt-3 flex flex-wrap items-center justify-end gap-1 border-t border-(--md-sys-color-outline-variant) pt-2",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function MobileEmpty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-(--md-sys-shape-corner-medium) border border-dashed border-(--md-sys-color-outline-variant) px-4 py-10 text-center text-sm text-(--md-sys-color-on-surface-variant)">
      {children}
    </div>
  );
}
