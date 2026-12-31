import { useOutletContext } from "react-router-dom";
import type { KemahKerja } from "@/services";

export interface KemahKerjaOutletContext {
  kegiatan: KemahKerja;
  reloadKegiatan: () => void;
}

export function useKemahKerjaOutlet() {
  return useOutletContext<KemahKerjaOutletContext>();
}
