import { useEffect, useState } from "react";
import {
  kemahKerjaService,
  type KemahKerjaKelompok,
  type KemahKerjaPeserta,
} from "@/services";
import { useKemahKerjaOutlet } from "@/hooks/useKemahKerjaOutlet";
import { ActionIconButton } from "@/components/ui/ActionIconButton";
import { Button } from "@/components/ui/Buttons";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import {
  MobileActions,
  MobileCard,
  MobileCardList,
  MobileEmpty,
  MobileField,
} from "@/components/ui/MobileCardList";
import { Select } from "@/components/ui/Select";

interface FormState {
  nama: string;
  area: string;
  ketua_id: string;
}

const EMPTY_FORM: FormState = { nama: "", area: "", ketua_id: "" };

export default function KemahKerjaKelompok() {
  const { kegiatan } = useKemahKerjaOutlet();

  const [kelompokList, setKelompokList] = useState<KemahKerjaKelompok[]>([]);
  const [pesertaList, setPesertaList] = useState<KemahKerjaPeserta[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<KemahKerjaKelompok | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Partial<Record<"nama", string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [generateCount, setGenerateCount] = useState("");
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<KemahKerjaKelompok | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const reload = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      kemahKerjaService.listKelompok(kegiatan.slug),
      kemahKerjaService.listPeserta(kegiatan.slug),
    ])
      .then(([kelompok, peserta]) => {
        if (cancelled) return;
        setKelompokList(kelompok);
        setPesertaList(peserta);
      })
      .catch(() => {
        // Error ditangani modal global.
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [kegiatan.slug, reloadKey]);

  const anggotaOf = (kelompokId: number) =>
    pesertaList.filter((peserta) => peserta.kelompok_id === kelompokId);

  const namaKetua = (kelompok: KemahKerjaKelompok) => {
    if (!kelompok.ketua_id) return "-";
    const ketua = pesertaList.find(
      (peserta) => peserta.mahasiswa_id === kelompok.ketua_id,
    );
    return ketua ? `${ketua.nama} (${ketua.nim})` : "-";
  };

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEdit = (kelompok: KemahKerjaKelompok) => {
    setEditing(kelompok);
    setForm({
      nama: kelompok.nama,
      area: kelompok.area,
      ketua_id: kelompok.ketua_id ? String(kelompok.ketua_id) : "",
    });
    setFormErrors({});
    setFormError(null);
    setIsFormOpen(true);
  };

  const anggotaEditing = editing ? anggotaOf(editing.id) : [];

  const openGenerate = () => {
    setGenerateCount("");
    setGenerateError(null);
    setIsGenerateOpen(true);
  };

  const handleGenerate = async () => {
    const jumlah = Number(generateCount);
    if (!Number.isInteger(jumlah) || jumlah < 1) {
      setGenerateError("Jumlah kelompok harus bilangan bulat minimal 1.");
      return;
    }
    if (jumlah > 50) {
      setGenerateError("Maksimal 50 kelompok sekaligus.");
      return;
    }

    setIsGenerating(true);
    setGenerateError(null);
    try {
      await kemahKerjaService.generateKelompok(kegiatan.slug, jumlah);
      setIsGenerateOpen(false);
      reload();
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : "Gagal membuat kelompok.",
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    const errors: Partial<Record<"nama", string>> = {};
    if (!form.nama.trim()) errors.nama = "Nama kelompok wajib diisi.";
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const payload = {
      nama: form.nama.trim(),
      area: form.area.trim(),
      ketua_id: form.ketua_id ? Number(form.ketua_id) : null,
    };

    setIsSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await kemahKerjaService.updateKelompok(kegiatan.slug, editing.id, payload);
      } else {
        await kemahKerjaService.createKelompok(kegiatan.slug, payload);
      }
      setIsFormOpen(false);
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan kelompok.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await kemahKerjaService.deleteKelompok(kegiatan.slug, deleteTarget.id);
      setDeleteTarget(null);
      reload();
    } catch {
      // Error ditangani modal global.
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-(--md-sys-color-on-surface)">
            Kelompok Pemetaan
          </h2>
          <p className="text-sm text-(--md-sys-color-on-surface-variant)">
            Setiap kelompok memetakan area/petak tertentu untuk digabung menjadi peta utuh.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outlined" onClick={openGenerate}>
            Generate Kelompok
          </Button>
          <Button size="sm" onClick={openCreate}>
            + Tambah Kelompok
          </Button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-(--md-sys-color-on-surface-variant)">Memuat...</p>
      ) : kelompokList.length === 0 ? (
        <MobileEmpty>Belum ada kelompok pada kegiatan ini.</MobileEmpty>
      ) : (
        <>
          <Card variant="outlined" className="hidden overflow-hidden p-0 md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-(--md-sys-color-surface-container-high) text-xs uppercase text-(--md-sys-color-on-surface-variant)">
                  <tr>
                    <th className="px-4 py-3">Nama</th>
                    <th className="px-4 py-3">Area / Petak Peta</th>
                    <th className="px-4 py-3">Anggota</th>
                    <th className="px-4 py-3">Ketua</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {kelompokList.map((kelompok) => (
                    <tr
                      key={kelompok.id}
                      className="border-t border-(--md-sys-color-outline-variant)"
                    >
                      <td className="px-4 py-3 font-semibold text-(--md-sys-color-on-surface)">
                        {kelompok.nama}
                      </td>
                      <td className="px-4 py-3 text-(--md-sys-color-on-surface)">
                        {kelompok.area || "-"}
                      </td>
                      <td className="px-4 py-3 text-(--md-sys-color-on-surface-variant)">
                        {anggotaOf(kelompok.id).length} orang
                      </td>
                      <td className="px-4 py-3 text-(--md-sys-color-on-surface)">
                        {namaKetua(kelompok)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <ActionIconButton
                            symbol="✎"
                            label="Edit kelompok"
                            onClick={() => openEdit(kelompok)}
                          />
                          <ActionIconButton
                            symbol="🗑"
                            label="Hapus kelompok"
                            tone="danger"
                            onClick={() => setDeleteTarget(kelompok)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <MobileCardList>
            {kelompokList.map((kelompok) => (
              <MobileCard key={kelompok.id}>
                <p className="font-semibold text-(--md-sys-color-on-surface)">
                  {kelompok.nama}
                </p>
                <div className="mt-2 space-y-1">
                  <MobileField label="Area">{kelompok.area || "-"}</MobileField>
                  <MobileField label="Anggota">
                    {anggotaOf(kelompok.id).length} orang
                  </MobileField>
                  <MobileField label="Ketua">{namaKetua(kelompok)}</MobileField>
                </div>
                <MobileActions>
                  <ActionIconButton
                    symbol="✎"
                    label="Edit kelompok"
                    onClick={() => openEdit(kelompok)}
                  />
                  <ActionIconButton
                    symbol="🗑"
                    label="Hapus kelompok"
                    tone="danger"
                    onClick={() => setDeleteTarget(kelompok)}
                  />
                </MobileActions>
              </MobileCard>
            ))}
          </MobileCardList>
        </>
      )}

      <Dialog
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editing ? "Edit Kelompok" : "Tambah Kelompok"}
      >
        <div className="space-y-4">
          {formError && <p className="text-xs text-red-500">{formError}</p>}

          <Input
            label="Nama Kelompok"
            value={form.nama}
            onChange={(event) =>
              setForm((current) => ({ ...current, nama: event.target.value }))
            }
            placeholder="Contoh: Kelompok A"
            error={formErrors.nama}
          />
          <Input
            label="Area / Petak Peta (opsional)"
            value={form.area}
            onChange={(event) =>
              setForm((current) => ({ ...current, area: event.target.value }))
            }
            placeholder="Contoh: Dusun Krajan — Blok Utara"
          />
          <div>
            <Select
              label="Ketua Kelompok"
              value={form.ketua_id}
              onValueChange={(value) =>
                setForm((current) => ({ ...current, ketua_id: value }))
              }
              options={[
                { value: "", label: "Belum ditentukan" },
                ...anggotaEditing.map((peserta) => ({
                  value: String(peserta.mahasiswa_id),
                  label: `${peserta.nama} (${peserta.nim})`,
                })),
              ]}
              disabled={!editing || anggotaEditing.length === 0}
            />
            <p className="mt-1 text-xs text-(--md-sys-color-on-surface-variant)">
              {!editing
                ? "Simpan kelompok dulu, lalu tambahkan anggota di tab Peserta."
                : anggotaEditing.length === 0
                  ? "Belum ada anggota. Tambahkan lewat tab Peserta."
                  : "Ketua dipilih dari anggota kelompok ini."}
            </p>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              variant="text"
              onClick={() => setIsFormOpen(false)}
              disabled={isSaving}
            >
              Batal
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        isOpen={isGenerateOpen}
        onClose={() => setIsGenerateOpen(false)}
        title="Generate Kelompok"
      >
        <div className="space-y-4">
          <p className="text-sm text-(--md-sys-color-on-surface-variant)">
            Buat beberapa kelompok sekaligus dengan nama berurutan (Kelompok 1,
            Kelompok 2, dst.). Area bisa dikosongkan dan diatur nanti.
          </p>
          {generateError && <p className="text-xs text-red-500">{generateError}</p>}
          <Input
            label="Jumlah Kelompok"
            type="number"
            inputMode="numeric"
            min={1}
            max={50}
            value={generateCount}
            onChange={(event) => setGenerateCount(event.target.value)}
            placeholder="mis. 5"
          />
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              variant="text"
              onClick={() => setIsGenerateOpen(false)}
              disabled={isGenerating}
            >
              Batal
            </Button>
            <Button onClick={handleGenerate} disabled={isGenerating}>
              {isGenerating ? "Membuat..." : "Generate"}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Kelompok"
      >
        <div className="space-y-4">
          <p className="text-sm text-(--md-sys-color-on-surface)">
            Yakin ingin menghapus <strong>{deleteTarget?.nama}</strong>? Anggota
            kelompok akan dilepas dan dikembalikan ke status belum punya kelompok.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="text"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
            >
              Batal
            </Button>
            <Button
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {isDeleting ? "Menghapus..." : "Hapus"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
