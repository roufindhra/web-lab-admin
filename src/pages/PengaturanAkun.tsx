import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Buttons";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { adminAuthService, eksporKampusService } from "@/services";
import { getFormErrorMessages } from "@/utils/errors";

export default function PengaturanAkun() {
  const { user, isDosen } = useAdminAuth();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-(--md-sys-color-on-surface)">
          Pengaturan Akun
        </h1>
        <p className="text-xs text-(--md-sys-color-on-surface-variant)">
          Kelola informasi dan keamanan akun kamu.
        </p>
      </div>

      <Card variant="outlined" className="space-y-3">
        <p className="text-xs font-bold text-(--md-sys-color-on-surface)">
          Informasi Akun
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <InfoItem label="Nama" value={user?.nama} />
          <InfoItem label="Surel" value={user?.surel ?? "-"} />
          <InfoItem label="Role" value={user?.role} />
        </div>
      </Card>

      <UbahPasswordCard />

      {isDosen && <HurufMutuCard />}
    </div>
  );
}

function HurufMutuCard() {
  const [daftar, setDaftar] = useState<{ min: string; huruf: string }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let cancelled = false;

    eksporKampusService
      .hurufMutu()
      .then((items) => {
        if (cancelled) return;
        setDaftar(
          items.map((item) => ({
            min: String(item.min),
            huruf: item.huruf,
          })),
        );
      })
      .catch(() => {
        // Error sudah ditampilkan otomatis di modal global.
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const simpan = () => {
    const bersih = daftar
      .filter((item) => item.min.trim() !== "" && item.huruf.trim() !== "")
      .map((item) => ({
        min: Number(item.min),
        huruf: item.huruf.trim(),
      }));

    if (bersih.length === 0) {
      setError("Isi minimal satu ambang huruf mutu.");
      return;
    }

    if (bersih.some((item) => !Number.isFinite(item.min))) {
      setError("Ambang batas harus berupa angka 0–100.");
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccess(false);

    eksporKampusService
      .simpanHurufMutu(bersih)
      .then((items) => {
        setDaftar(
          items.map((item) => ({
            min: String(item.min),
            huruf: item.huruf,
          })),
        );
        setSuccess(true);
      })
      .catch((err) => {
        const messages = getFormErrorMessages(err);
        setError(messages.length > 0 ? messages.join(" ") : null);
      })
      .finally(() => setIsSaving(false));
  };

  return (
    <Card variant="outlined" className="space-y-4">
      <div>
        <p className="text-xs font-bold text-(--md-sys-color-on-surface)">
          Huruf Mutu
        </p>
        <p className="text-[11px] text-(--md-sys-color-on-surface-variant)">
          Berlaku untuk semua praktikum dan ekspor format kampus.
        </p>
      </div>

      {isLoading ? (
        <p className="text-xs text-(--md-sys-color-on-surface-variant)">
          Memuat...
        </p>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 text-[11px] font-semibold text-(--md-sys-color-on-surface-variant)">
            <span>Nilai minimum</span>
            <span>Huruf</span>
            <span />
          </div>
          {daftar.map((item, index) => (
            <div
              key={index}
              className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2"
            >
              <Input
                type="number"
                min={0}
                max={100}
                value={item.min}
                onChange={(event) =>
                  setDaftar((current) =>
                    current.map((row, i) =>
                      i === index
                        ? { ...row, min: event.target.value }
                        : row,
                    ),
                  )
                }
              />
              <Input
                value={item.huruf}
                onChange={(event) =>
                  setDaftar((current) =>
                    current.map((row, i) =>
                      i === index
                        ? { ...row, huruf: event.target.value }
                        : row,
                    ),
                  )
                }
                placeholder="A"
              />
              <Button
                variant="text"
                size="sm"
                onClick={() =>
                  setDaftar((current) =>
                    current.filter((_, i) => i !== index),
                  )
                }
                className="px-2 text-red-600 dark:text-red-400"
              >
                Hapus
              </Button>
            </div>
          ))}

          <Button
            variant="outlined"
            size="sm"
            onClick={() =>
              setDaftar((current) => [...current, { min: "", huruf: "" }])
            }
            className="w-full sm:w-auto"
          >
            + Tambah Ambang
          </Button>
        </div>
      )}

      {error && <p className="text-xs text-red-500">{error}</p>}
      {success && (
        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
          Huruf mutu tersimpan.
        </p>
      )}

      <div>
        <Button
          variant="filled"
          onClick={simpan}
          disabled={isSaving || isLoading}
          className="w-full sm:w-auto"
        >
          {isSaving ? "Menyimpan..." : "Simpan Huruf Mutu"}
        </Button>
      </div>
    </Card>
  );
}

function InfoItem({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-(--md-sys-color-on-surface-variant)">
        {label}
      </p>
      <p className="break-words text-xs font-medium text-(--md-sys-color-on-surface)">
        {value ?? "-"}
      </p>
    </div>
  );
}

function UbahPasswordCard() {
  const [password, setPassword] = useState("");
  const [passwordBaru, setPasswordBaru] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;

    if (passwordBaru.length < 8) {
      setError("Password baru minimal 8 karakter.");
      return;
    }
    if (passwordBaru !== konfirmasi) {
      setError("Konfirmasi password baru tidak cocok.");
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccess(false);

    adminAuthService
      .changePassword({
        password,
        password_baru: passwordBaru,
        password_baru_confirmation: konfirmasi,
      })
      .then(() => {
        setSuccess(true);
        setPassword("");
        setPasswordBaru("");
        setKonfirmasi("");
      })
      .catch((err) => {
        // Error validasi (422) tampil inline; error lain ditangani modal global.
        const messages = getFormErrorMessages(err);
        setError(messages.length > 0 ? messages.join(" ") : null);
      })
      .finally(() => setIsSaving(false));
  };

  return (
    <Card variant="outlined">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <p className="text-xs font-bold text-(--md-sys-color-on-surface)">
            Ubah Password
          </p>
          <p className="text-[11px] text-(--md-sys-color-on-surface-variant)">
            Password baru minimal 8 karakter.
          </p>
        </div>

        <div className="grid gap-3 sm:max-w-sm">
          <Input
            label="Password Saat Ini"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Input
            label="Password Baru"
            type="password"
            value={passwordBaru}
            onChange={(e) => setPasswordBaru(e.target.value)}
            required
          />
          <Input
            label="Konfirmasi Password Baru"
            type="password"
            value={konfirmasi}
            onChange={(e) => setKonfirmasi(e.target.value)}
            required
          />
        </div>

        {error && <p className="text-xs text-red-500">{error}</p>}
        {success && (
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            Password berhasil diubah.
          </p>
        )}

        <div>
          <Button
            type="submit"
            variant="filled"
            disabled={isSaving}
            className="w-full sm:w-auto"
          >
            {isSaving ? "Menyimpan..." : "Simpan Password Baru"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
