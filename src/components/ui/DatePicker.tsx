import { useId, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { DayPicker, type Matcher } from "react-day-picker";
import { id as localeId } from "react-day-picker/locale";
import "react-day-picker/style.css";
import "./date-picker.css";
import { cn } from "@/utils/cn";

interface DatePickerProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  error?: string;
  containerClassName?: string;
  className?: string;
  id?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  title?: string;
}

function parseTanggal(value?: string): Date | undefined {
  if (!value) return undefined;

  const [tahun, bulan, hari] = value.slice(0, 10).split("-").map(Number);
  if (!tahun || !bulan || !hari) return undefined;

  const tanggal = new Date(tahun, bulan - 1, hari);
  if (Number.isNaN(tanggal.getTime())) return undefined;

  return tanggal;
}

function formatTanggalIso(date: Date): string {
  const tahun = date.getFullYear();
  const bulan = String(date.getMonth() + 1).padStart(2, "0");
  const hari = String(date.getDate()).padStart(2, "0");

  return `${tahun}-${bulan}-${hari}`;
}

function formatTanggalTampilan(value: string): string {
  const date = parseTanggal(value);
  if (!date) return "";

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function DatePicker({
  value,
  onChange,
  label,
  error,
  containerClassName,
  className,
  id,
  min,
  max,
  disabled = false,
  title,
}: DatePickerProps) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const [open, setOpen] = useState(false);

  const tanggal = parseTanggal(value);
  const minDate = parseTanggal(min);
  const maxDate = parseTanggal(max);

  const disabledDays: Matcher[] = [];
  if (minDate) disabledDays.push({ before: minDate });
  if (maxDate) disabledDays.push({ after: maxDate });

  return (
    <div className={cn("w-full space-y-1", containerClassName)}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold text-(--md-sys-color-on-surface)"
        >
          {label}
        </label>
      )}

      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button
            type="button"
            id={inputId}
            disabled={disabled}
            title={title}
            aria-label={title ?? label ?? "Pilih tanggal"}
            className={cn(
              "flex min-h-11 w-full items-center justify-between gap-2 rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline) bg-(--md-sys-color-surface) px-3.5 py-2 text-left text-base text-(--md-sys-color-on-surface) transition-all focus:border-(--md-sys-color-primary) focus:outline-none focus:ring-1 focus:ring-(--md-sys-color-primary) disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0 sm:text-sm",
              error && "border-red-500 focus:ring-red-500",
              className,
            )}
          >
            <span
              className={cn(
                "truncate",
                !value && "text-(--md-sys-color-on-surface-variant)",
              )}
            >
              {value ? formatTanggalTampilan(value) : "Pilih tanggal"}
            </span>
            <svg
              className="size-4 shrink-0 text-(--md-sys-color-on-surface-variant)"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M8 7V3m8 4V3M4 11h16M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z"
              />
            </svg>
          </button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={6}
            collisionPadding={12}
            className="z-50 rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-high) p-3 shadow-lg outline-none"
          >
            <DayPicker
              mode="single"
              selected={tanggal}
              onSelect={(date) => {
                onChange(date ? formatTanggalIso(date) : "");
                setOpen(false);
              }}
              defaultMonth={tanggal ?? new Date()}
              locale={localeId}
              weekStartsOn={1}
              showOutsideDays={false}
              disabled={disabledDays.length > 0 ? disabledDays : undefined}
              className="rdp-admin"
            />

            {value && (
              <div className="mt-2 flex justify-end border-t border-(--md-sys-color-outline-variant) pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                  }}
                  className="rounded px-2 py-1 text-xs font-semibold text-(--md-sys-color-on-surface-variant) hover:bg-(--md-sys-color-surface-container-high) hover:text-(--md-sys-color-on-surface)"
                >
                  Kosongkan
                </button>
              </div>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
