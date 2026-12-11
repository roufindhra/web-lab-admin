import React, { useEffect } from "react";
import { cn } from "@/utils/cn";

interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export const Dialog: React.FC<DialogProps> = ({
  isOpen,
  onClose,
  title,
  children,
  className,
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-fade-in"
        onClick={onClose}
      />

      <div
        className={cn(
          "md-dialog-container relative z-10 flex max-h-[92dvh] w-full animate-sheet-in flex-col overflow-hidden rounded-t-2xl bg-(--md-sys-color-surface-container-high) p-0 pb-[env(safe-area-inset-bottom)] shadow-lg sm:max-h-[85vh] sm:max-w-lg sm:rounded-(--md-sys-shape-corner-large) sm:pb-0",
          className,
        )}
      >
        {title && (
          <div className="flex items-center justify-between gap-3 border-b border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-high) px-4 py-3 sm:px-6 sm:py-4">
            <h3 className="text-base font-bold text-(--md-sys-color-on-surface) sm:text-lg">
              {title}
            </h3>

            <button
              onClick={onClose}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-(--md-sys-color-on-surface) transition-colors hover:bg-(--md-sys-color-surface-container-high) hover:text-gray-600 sm:h-8 sm:w-8"
              aria-label="Tutup dialog"
            >
              ✕
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {children}
        </div>
      </div>
    </div>
  );
};
