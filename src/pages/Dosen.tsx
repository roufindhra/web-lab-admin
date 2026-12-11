import { useEffect, useState } from "react";
import {
  dosenService,
  praktikumService,
  type Dosen,
  type DosenPayload,
  type Praktikum,
} from "@/services";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { getFormErrorMessages } from "@/utils/errors";
import { ActionIconButton } from "@/components/ui/ActionIconButton";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Buttons";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import {
  MobileActions,
  MobileCard,
  MobileCardList,
  MobileEmpty,
  MobileField,
} from "@/components/ui/MobileCardList";
import { MobileSortBar } from "@/components/ui/MobileSortBar";
import { Select } from "@/components/ui/Select";
import { SortSummary } from "@/components/ui/SortSummary";
import { SortableTh } from "@/components/ui/SortableTh";
import { useTableSort } from "@/hooks/useTableSort";

const SEARCH_DEBOUNCE_MS = 400;

type StatusFilter = "all" | "active" | "inactive";

interface FormState {
  nama: string;
  nip: string;
  surel: string;
  kepakaran: string[];
  pengampu: string[];
  is_active: boolean;
}

const EMPTY_FORM: FormState = {
  nama: "",
  nip: "",
  surel: "",
  kepakaran: [""],
  pengampu: [],
  is_active: true,
};

export default function DosenPage() {
  const { user } = useAdminAuth();
  const [dosenList, setDosenList] = useState<Dosen[]>([]);
  const [meta, setMeta] = useState<{
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  } | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const { sorts, toggleSort, removeSort, resetSort } = useTableSort(
    { column: "nama", direction: "asc" },
    () => setPage(1),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const [praktikumOptions, setPraktikumOptions] = useState<Praktikum[]>([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Dosen | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Dosen | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [resetTarget, setResetTarget] = useState<Dosen | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;

    dosenService
      .getAll({
        search: debouncedSearch || undefined,
        status: statusFilter,
        page,
        sorts,
      })
      .then((response) => {
        if (cancelled) return;
        setDosenList(response.data);
        setMeta(response.meta);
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
  }, [debouncedSearch, statusFilter, page, sorts, refreshKey]);

  useEffect(() => {
    let cancelled = false;

    praktikumService
      .getAll()
      .then((options) => {
        if (!cancelled) setPraktikumOptions(options);
      })
      .catch(() => {
        // Error sudah ditampilkan otomatis di modal global.
      })
      .finally(() => {
        if (!cancelled) setIsLoadingOptions(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const isSelf = editTarget !== null && user !== null && editTarget.id === user.id;

  const openCreate = () => {
    setEditTarget(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEdit = (dosen: Dosen) => {
    setEditTarget(dosen);
    setForm({
      nama: dosen.nama,
      nip: dosen.nip,
      surel: dosen.surel ?? "",
      kepakaran: dosen.kepakaran.length > 0 ? [...dosen.kepakaran] : [""],
      pengampu: [...dosen.pengampu],
      is_active: dosen.is_active,
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditTarget(null);
    setFormError(null);
  };

  const handleSave = () => {
    if (isSaving) return;

    setIsSaving(true);
    setFormError(null);

    const payload: DosenPayload = {
      nama: form.nama.trim(),
      nip: form.nip.trim(),
      surel: form.surel.trim() === "" ? null : form.surel.trim(),
      kepakaran: form.kepakaran
        .map((item) => item.trim())
        .filter((item) => item !== ""),
      pengampu: form.pengampu,
      is_active: form.is_active,
    };

    const request =
      editTarget === null
        ? dosenService.create(payload)
        : dosenService.update(editTarget.id, payload);

    request
      .then(() => {
        setIsFormOpen(false);
        setEditTarget(null);
        setRefreshKey((key) => key + 1);
      })
      .catch((err) => {
        const messages = getFormErrorMessages(err);
        setFormError(messages.length > 0 ? messages.join(" ") : null);
      })
      .finally(() => {
        setIsSaving(false);
      });
  };

  const handleDelete = () => {
    if (deleteTarget === null || isDeleting) return;

    setIsDeleting(true);

    dosenService
      .remove(deleteTarget.id)
      .then(() => {
        setDeleteTarget(null);
        setRefreshKey((key) => key + 1);
      })
      .catch(() => {
        // Error sudah ditampilkan otomatis di modal global.
        setDeleteTarget(null);
      })
      .finally(() => {
        setIsDeleting(false);
      });
  };

  const handleReset = () => {
    if (resetTarget === null || isResetting) return;

    setIsResetting(true);
    setResetError(null);

    dosenService
      .resetPassword(resetTarget.id)
      .then((response) => {
        setResetTarget(null);
        setResetMessage(response.message);
      })
      .catch((err) => {
        const messages = getFormErrorMessages(err);
        setResetError(messages.length > 0 ? messages.join(" ") : null);
      })
      .finally(() => {
        setIsResetting(false);
      });
  };

  const isFormValid =
    form.nama.trim() !== "" &&
    /^[0-9]+$/.test(form.nip.trim()) &&
    (!isSelf || form.is_active);

  const statusOptions = [
    { value: "all", label: "Semua status" },
    { value: "active", label: "Aktif" },
    { value: "inactive", label: "Nonaktif" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold text-(--md-sys-color-on-surface)">
            Dosen
          </h1>
          <p className="mt-1 text-sm text-(--md-sys-color-on-surface-variant)">
            Kelola akun dosen, kepakaran, dan praktikum yang diampu.
          </p>
        </div>
        <Button
          variant="filled"
          onClick={openCreate}
          className="w-full sm:w-auto"
        >
          + Tambah Dosen
        </Button>
      </div>

      {resetMessage && (
        <p className="rounded-(--md-sys-shape-corner-medium) border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400">
          {resetMessage}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Cari nama, NIP, atau surel..."
          containerClassName="w-full sm:w-64"
        />
        <Select
          options={statusOptions}
          value={statusFilter}
          onValueChange={(value) => {
            setPage(1);
            setStatusFilter(value as StatusFilter);
          }}
          containerClassName="w-full sm:w-40"
        />
        <SortSummary
          sorts={sorts}
          onRemove={removeSort}
          onReset={resetSort}
        />
      </div>

      <div className="hidden md:block">
        <Card variant="outlined" className="p-0 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-low) text-xs uppercase text-(--md-sys-color-on-surface-variant)">
            <tr>
              <SortableTh
                label="Nama"
                column="nama"
                sorts={sorts}
                onSort={toggleSort}
              />
              <SortableTh
                label="NIP"
                column="nip"
                sorts={sorts}
                onSort={toggleSort}
                align="center"
              />
              <SortableTh
                label="Surel"
                column="surel"
                sorts={sorts}
                onSort={toggleSort}
                align="center"
              />
              <th className="px-4 py-3 text-center">Kepakaran</th>
              <th className="px-4 py-3 text-center">Pengampu</th>
              <SortableTh
                label="Status"
                column="is_active"
                sorts={sorts}
                onSort={toggleSort}
                align="center"
              />
              <th className="px-4 py-3 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--md-sys-color-outline-variant) text-(--md-sys-color-on-surface)">
            {isLoading ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-12 text-center text-(--md-sys-color-on-surface-variant)"
                >
                  Memuat...
                </td>
              </tr>
            ) : dosenList.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-12 text-center text-(--md-sys-color-on-surface-variant)"
                >
                  Belum ada data dosen.
                </td>
              </tr>
            ) : (
              dosenList.map((dosen) => (
                <tr
                  key={dosen.id}
                  className="hover:bg-(--md-sys-color-surface-container-high) transition-colors"
                >
                  <td className="px-4 py-3 font-medium">{dosen.nama}</td>
                  <td className="px-4 py-3 text-center font-mono text-xs text-(--md-sys-color-on-surface-variant)">
                    {dosen.nip}
                  </td>
                  <td className="px-4 py-3 text-center text-xs text-(--md-sys-color-on-surface-variant)">
                    {dosen.surel ?? "-"}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex flex-wrap justify-center gap-1">
                      {dosen.kepakaran.length === 0 ? (
                        <span className="text-(--md-sys-color-on-surface-variant) opacity-50">
                          -
                        </span>
                      ) : (
                        dosen.kepakaran.map((item) => (
                          <span
                            key={item}
                            className="rounded-full bg-(--md-sys-color-surface-container) px-2 py-0.5 text-xs text-(--md-sys-color-on-surface-variant)"
                          >
                            {item}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex flex-wrap justify-center gap-1">
                      {dosen.pengampu.length === 0 ? (
                        <span className="text-(--md-sys-color-on-surface-variant) opacity-50">
                          -
                        </span>
                      ) : (
                        dosen.pengampu.map((item) => (
                          <span
                            key={item}
                            className="rounded-full bg-(--md-sys-color-surface-container) px-2 py-0.5 text-xs text-(--md-sys-color-on-surface-variant)"
                          >
                            {item}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Badge tone={dosen.is_active ? "success" : "neutral"}>
                      {dosen.is_active ? "Aktif" : "Nonaktif"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex justify-center gap-1">
                      <ActionIconButton
                        symbol="✎"
                        label="Edit"
                        onClick={() => openEdit(dosen)}
                      />
                      <ActionIconButton
                        symbol="🔑"
                        label="Reset password ke NIP"
                        onClick={() => {
                          setResetError(null);
                          setResetTarget(dosen);
                        }}
                        disabled={dosen.id === user?.id}
                        title={
                          dosen.id === user?.id
                            ? "Tidak dapat mereset password akun sendiri di sini"
                            : "Reset password ke NIP"
                        }
                      />
                      <ActionIconButton
                        symbol="🗑"
                        label="Hapus"
                        tone="danger"
                        onClick={() => setDeleteTarget(dosen)}
                        disabled={dosen.id === user?.id}
                        title={
                          dosen.id === user?.id
                            ? "Tidak dapat menghapus akun sendiri"
                            : "Hapus"
                        }
                      />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>
      </div>

      <MobileSortBar
        options={[
          { value: "nama", label: "Nama" },
          { value: "nip", label: "NIP" },
          { value: "surel", label: "Surel" },
          { value: "is_active", label: "Status" },
        ]}
        sorts={sorts}
        onSort={toggleSort}
        onReset={resetSort}
      />

      <MobileCardList>
        {isLoading ? (
          <MobileEmpty>Memuat...</MobileEmpty>
        ) : dosenList.length === 0 ? (
          <MobileEmpty>Belum ada data dosen.</MobileEmpty>
        ) : (
          dosenList.map((dosen) => (
            <MobileCard key={dosen.id}>
              <div className="break-words font-semibold text-(--md-sys-color-on-surface)">
                {dosen.nama}
              </div>
              <div className="mt-1">
                <MobileField label="NIP">
                  <span className="font-mono">{dosen.nip}</span>
                </MobileField>
                <MobileField label="Surel">{dosen.surel ?? "-"}</MobileField>
                <MobileField label="Kepakaran">
                  {dosen.kepakaran.length === 0 ? (
                    <span className="text-(--md-sys-color-on-surface-variant) opacity-50">
                      -
                    </span>
                  ) : (
                    <span className="flex flex-wrap justify-end gap-1">
                      {dosen.kepakaran.map((item) => (
                        <span
                          key={item}
                          className="rounded-full bg-(--md-sys-color-surface-container) px-2 py-0.5 text-xs text-(--md-sys-color-on-surface-variant)"
                        >
                          {item}
                        </span>
                      ))}
                    </span>
                  )}
                </MobileField>
                <MobileField label="Pengampu">
                  {dosen.pengampu.length === 0 ? (
                    <span className="text-(--md-sys-color-on-surface-variant) opacity-50">
                      -
                    </span>
                  ) : (
                    <span className="flex flex-wrap justify-end gap-1">
                      {dosen.pengampu.map((item) => (
                        <span
                          key={item}
                          className="rounded-full bg-(--md-sys-color-surface-container) px-2 py-0.5 text-xs text-(--md-sys-color-on-surface-variant)"
                        >
                          {item}
                        </span>
                      ))}
                    </span>
                  )}
                </MobileField>
                <MobileField label="Status">
                  <Badge tone={dosen.is_active ? "success" : "neutral"}>
                    {dosen.is_active ? "Aktif" : "Nonaktif"}
                  </Badge>
                </MobileField>
              </div>
              <MobileActions>
                <ActionIconButton
                  symbol="✎"
                  label="Edit"
                  onClick={() => openEdit(dosen)}
                />
                <ActionIconButton
                  symbol="🔑"
                  label="Reset password ke NIP"
                  onClick={() => {
                    setResetError(null);
                    setResetTarget(dosen);
                  }}
                  disabled={dosen.id === user?.id}
                  title={
                    dosen.id === user?.id
                      ? "Tidak dapat mereset password akun sendiri di sini"
                      : "Reset password ke NIP"
                  }
                />
                <ActionIconButton
                  symbol="🗑"
                  label="Hapus"
                  tone="danger"
                  onClick={() => setDeleteTarget(dosen)}
                  disabled={dosen.id === user?.id}
                  title={
                    dosen.id === user?.id
                      ? "Tidak dapat menghapus akun sendiri"
                      : "Hapus"
                  }
                />
              </MobileActions>
            </MobileCard>
          ))
        )}
      </MobileCardList>

      {meta && meta.last_page > 1 && (
        <div className="flex flex-col gap-2 text-sm text-(--md-sys-color-on-surface-variant) sm:flex-row sm:items-center sm:justify-end">
          <Button
            variant="outlined"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Sebelumnya
          </Button>
          <span className="whitespace-nowrap text-center">
            Halaman {meta.current_page} / {meta.last_page}
          </span>
          <Button
            variant="outlined"
            size="sm"
            disabled={page >= meta.last_page}
            onClick={() => setPage(page + 1)}
          >
            Berikutnya
          </Button>
        </div>
      )}

      <Dialog
        isOpen={isFormOpen}
        onClose={closeForm}
        title={editTarget === null ? "Tambah Dosen" : "Edit Dosen"}
        className="max-w-2xl"
      >
        <div className="space-y-4">
          {formError && <p className="text-sm text-red-500">{formError}</p>}

          <Input
            label="Nama"
            value={form.nama}
            onChange={(event) =>
              setForm((current) => ({ ...current, nama: event.target.value }))
            }
            placeholder="mis. Dr. Nama Dosen, S.T., M.T."
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="NIP"
              value={form.nip}
              inputMode="numeric"
              onChange={(event) =>
                setForm((current) => ({ ...current, nip: event.target.value }))
              }
              placeholder="mis. 198510112019032015"
              className="font-mono"
            />
            <Input
              label="Surel"
              type="email"
              value={form.surel}
              onChange={(event) =>
                setForm((current) => ({ ...current, surel: event.target.value }))
              }
              placeholder="mis. dosen@upnyk.ac.id"
            />
          </div>

          {form.nip.trim() !== "" && !/^[0-9]+$/.test(form.nip.trim()) && (
            <p className="text-xs text-red-500">NIP hanya boleh berisi angka.</p>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-(--md-sys-color-on-surface)">
                Kepakaran
              </label>
              <Button
                type="button"
                variant="outlined"
                size="sm"
                onClick={() =>
                  setForm((current) => ({
                    ...current,
                    kepakaran: [...current.kepakaran, ""],
                  }))
                }
              >
                + Tambah Kepakaran
              </Button>
            </div>
            <div className="space-y-2">
              {form.kepakaran.map((item, index) => (
                <div key={index} className="flex flex-wrap items-end gap-2">
                  <Input
                    value={item}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        kepakaran: current.kepakaran.map((value, i) =>
                          i === index ? event.target.value : value,
                        ),
                      }))
                    }
                    placeholder="mis. Penginderaan Jauh"
                    containerClassName="flex-1"
                  />
                  <Button
                    type="button"
                    variant="text"
                    size="sm"
                    className="px-2 py-1 text-red-600 hover:underline dark:text-red-400"
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        kepakaran: current.kepakaran.filter((_, i) => i !== index),
                      }))
                    }
                    aria-label={`Hapus kepakaran baris ${index + 1}`}
                  >
                    Hapus
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-(--md-sys-color-on-surface)">
              Pengampu Praktikum
            </label>
            {isLoadingOptions ? (
              <p className="text-xs text-(--md-sys-color-on-surface-variant)">
                Memuat daftar praktikum...
              </p>
            ) : praktikumOptions.length === 0 ? (
              <p className="text-xs text-(--md-sys-color-on-surface-variant)">
                Belum ada praktikum terdaftar.
              </p>
            ) : (
              <div className="max-h-40 space-y-1 overflow-y-auto rounded-(--md-sys-shape-corner-medium) border border-(--md-sys-color-outline-variant) p-2">
                {praktikumOptions.map((option) => {
                  const checked = form.pengampu.includes(option.label);

                  return (
                    <Checkbox
                      key={option.id}
                      label={option.label}
                      checked={checked}
                      onCheckedChange={() =>
                        setForm((current) => ({
                          ...current,
                          pengampu: checked
                            ? current.pengampu.filter((item) => item !== option.label)
                            : [...current.pengampu, option.label],
                        }))
                      }
                    />
                  );
                })}
              </div>
            )}
          </div>

          <Checkbox
            label="Aktif"
            checked={form.is_active}
            disabled={isSelf}
            onCheckedChange={(checked) =>
              setForm((current) => ({ ...current, is_active: checked }))
            }
          />
          {isSelf && (
            <p className="text-xs text-(--md-sys-color-on-surface-variant)">
              Akun sendiri tidak dapat dinonaktifkan dari halaman ini.
            </p>
          )}
          <p className="text-xs text-(--md-sys-color-on-surface-variant)">
            Password awal dosen baru adalah NIP. Gunakan aksi Reset Password
            untuk mengembalikannya ke NIP.
          </p>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="outlined" onClick={closeForm} disabled={isSaving}>
              Batal
            </Button>
            <Button
              variant="filled"
              onClick={handleSave}
              disabled={!isFormValid || isSaving}
            >
              {isSaving ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Dosen"
      >
        <div className="space-y-4">
          <p className="text-sm text-(--md-sys-color-on-surface-variant)">
            Hapus{" "}
            <span className="font-medium text-(--md-sys-color-on-surface)">
              {deleteTarget?.nama}
            </span>
            ? Semua sesi aktif akan dicabut dan data dosen dihapus permanen.
          </p>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              variant="outlined"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
            >
              Batal
            </Button>
            <Button variant="filled" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? "Menghapus..." : "Hapus"}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        isOpen={resetTarget !== null}
        onClose={() => setResetTarget(null)}
        title="Reset Password Dosen"
      >
        <div className="space-y-4">
          <p className="text-sm text-(--md-sys-color-on-surface-variant)">
            Password{" "}
            <span className="font-medium text-(--md-sys-color-on-surface)">
              {resetTarget?.nama}
            </span>{" "}
            akan direset ke NIP dan semua sesi aktif akan keluar. Lanjutkan?
          </p>
          {resetError && <p className="text-xs text-red-500">{resetError}</p>}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              variant="outlined"
              onClick={() => setResetTarget(null)}
              disabled={isResetting}
            >
              Batal
            </Button>
            <Button
              variant="filled"
              onClick={handleReset}
              disabled={isResetting}
            >
              {isResetting ? "Mereset..." : "Reset Password"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
