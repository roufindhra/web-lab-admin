import { useOutletContext } from "react-router-dom";
import type { Praktikum } from "@/services";

export interface PraktikumOutletContext {
  praktikum: Praktikum;
}

export function usePraktikumOutlet() {
  return useOutletContext<PraktikumOutletContext>();
}
