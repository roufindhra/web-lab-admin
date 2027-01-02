import React, { useState, useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { SidebarItem } from "../components/SidebarItem";
import type { MenuItem } from "./types";
import { praktikumService } from "@/services";
import { useAdminAuth } from "@/contexts/AdminAuthContext";

interface SideBarProps {
  isOpen: boolean;
  onClose: () => void;
}

const STATIC_MENU_ITEMS = [
  { id: "sidebar-dashboard", label: "Dashboard", path: "/" },
  { id: "sidebar-mahasiswa", label: "Mahasiswa", path: "/mahasiswa" },
  { id: "sidebar-asisten", label: "Asisten", path: "/asisten" },
  { id: "sidebar-dosen", label: "Dosen", path: "/dosen" },
  { id: "sidebar-kurikulum", label: "Kurikulum", path: "/kurikulum" },
  { id: "sidebar-kemahkerja", label: "Kemah Kerja", path: "/kemahkerja"},
];

const ALAT_MENU_ITEMS: MenuItem = {
  id: 1,
  label: "Alat",
  path: "/alat",
  children: [
    { id: 1, label: "Inventaris Alat", path: "/alat-invent" },
    { id: 2, label: "Peminjaman Alat", path: "/alat-peminjaman" },
    { id: 3, label: "Harga Sewa", path: "/harga-sewa" },
    { id: 4, label: "Riwayat Alat", path: "/alat-log" },
  ],
};

export const Sidebar: React.FC<SideBarProps> = ({ isOpen, onClose }) => {
  const { isDosen, ampuKemahKerja } = useAdminAuth();
  const { pathname } = useLocation();
  const lastPathname = useRef(pathname);
  const [praktikumMenu, setPraktikumMenu] = useState<MenuItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Tutup drawer saat pindah halaman, khusus layar kecil agar desktop tetap terbuka.
  useEffect(() => {
    if (lastPathname.current === pathname) return;
    lastPathname.current = pathname;
    if (window.matchMedia("(max-width: 1023px)").matches) onClose();
  }, [pathname, onClose]);

  useEffect(() => {
    let isMounted = true;

    const fetchMenuItems = async () => {
      try {
        const praktikumList = await praktikumService.getAll();
        const items: MenuItem[] = praktikumList.map((praktikum) => ({
          id: praktikum.id,
          label: praktikum.label,
          path: `/praktikum/${praktikum.slug}`,
        }));

        if (isMounted) {
          setPraktikumMenu({
            id: 0,
            label: "Praktikum",
            path: "/praktikum",
            children: items,
          });
        }
      } catch (error) {
        console.error("Error fetching praktikum menu items:", error);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchMenuItems();

    return () => {
      isMounted = false;
    };
  }, []);

  // Tutup dengan Escape dan kunci scroll body hanya saat drawer tampil di layar kecil.
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    const mobileQuery = window.matchMedia("(max-width: 1023px)");
    const previousOverflow = document.body.style.overflow;

    const applyScrollLock = () => {
      document.body.style.overflow =
        mobileQuery.matches && isOpen ? "hidden" : previousOverflow;
    };

    applyScrollLock();
    mobileQuery.addEventListener("change", applyScrollLock);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      mobileQuery.removeEventListener("change", applyScrollLock);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  const staticMenuItems = isDosen
    ? STATIC_MENU_ITEMS
    : STATIC_MENU_ITEMS.filter(
        (item) =>
          item.path !== "/asisten" &&
          item.path !== "/dosen" &&
          item.path !== "/kurikulum" &&
          (item.path !== "/kemahkerja" || ampuKemahKerja.length > 0),
      );

  const alatMenuItems: MenuItem = isDosen
    ? ALAT_MENU_ITEMS
    : {
        ...ALAT_MENU_ITEMS,
        children: ALAT_MENU_ITEMS.children?.filter(
          (child) =>
            child.path === "/alat-invent" || child.path === "/alat-peminjaman",
        ),
      };

  return (
    <>
      <div
        className={`fixed inset-0 z-20 bg-black/40 backdrop-blur-sm transition-opacity duration-300 lg:hidden ${
          isOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        id="app-sidebar"
        role="dialog"
        aria-modal="true"
        aria-label="Menu navigasi"
        className={`fixed inset-y-0 left-0 z-30 flex w-64 max-w-[85vw] flex-col border-r border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface-container-high) text-(--md-sys-color-on-surface) transition-transform duration-300 ease-[cubic-bezier(0.2,0.0,0.0,1.0)] ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div
          id="sidebar-header"
          className="flex h-16 shrink-0 items-center justify-between border-b border-(--md-sys-color-outline-variant) px-5"
        >
          <span className="text-base font-bold tracking-tight text-(--md-sys-color-on-surface)">
            Lab SGG Admin
          </span>
          <button
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-(--md-sys-shape-corner-medium) text-sm font-semibold text-(--md-sys-color-on-surface) transition-colors hover:bg-(--md-sys-color-primary-container)"
            aria-label="Tutup sidebar"
          >
            ✕
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto overscroll-contain p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {staticMenuItems.map((item) => (
            <NavLink
              key={item.path}
              id={item.id}
              to={item.path}
              className={({ isActive }) =>
                `flex min-h-11 items-center rounded-(--md-sys-shape-corner-full) px-4 py-2.5 text-sm font-semibold transition-all ${
                  isActive
                    ? "bg-(--md-sys-color-primary-container) text-(--md-sys-color-on-primary-container)"
                    : "text-(--md-sys-color-on-surface) opacity-80 hover:bg-(--md-sys-color-surface) hover:opacity-100"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}

          <SidebarItem item={alatMenuItems} />

          {isLoading ? (
            <div className="px-4 py-2 text-xs font-medium text-(--md-sys-color-on-surface) opacity-50 animate-pulse">
              Memuat praktikum...
            </div>
          ) : (
            praktikumMenu && <SidebarItem item={praktikumMenu} />
          )}
        </nav>

        <div className="shrink-0 border-t border-(--md-sys-color-on-primary)/20 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <NavLink
            id="sidebar-pengaturan-akun"
            to="/pengaturan-akun"
            className={({ isActive }) =>
              `flex min-h-11 items-center rounded-(--md-sys-shape-corner-full) px-4 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-(--md-sys-color-primary-container) text-(--md-sys-color-on-primary-container) font-semibold"
                  : "hover:bg-(--md-sys-color-primary-container)"
              }`
            }
          >
            Pengaturan Akun
          </NavLink>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
