import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Button } from "@/components/ui/Buttons";

interface HeaderProps {
  isSidebarOpen: boolean;
  onMenuClick: () => void;
}

function Header({ isSidebarOpen, onMenuClick }: HeaderProps) {
  const { user, logout } = useAdminAuth();

  return (
    <header className="flex h-16 w-full items-center justify-between gap-3 border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)] px-4 transition-all duration-300 sm:px-6">
      <div
        className={`flex min-w-0 items-center gap-3 transition-all duration-300 ${
          isSidebarOpen ? "lg:ml-64" : "lg:ml-0"
        }`}
      >
        {!isSidebarOpen && (
          <Button
            type="button"
            variant="filled"
            size="sm"
            onClick={onMenuClick}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg p-0 text-base"
            title="Buka Sidebar"
            aria-label="Buka sidebar"
            aria-expanded={isSidebarOpen}
            aria-controls="app-sidebar"
          >
            ☰
          </Button>
        )}

        <span className="truncate text-base font-semibold leading-none text-[var(--md-sys-color-on-surface)]">
          {user?.nama ?? "Pengguna Admin"}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <ThemeToggle />

        <Button
          type="button"
          variant="filled"
          size="sm"
          onClick={() => void logout()}
        >
          Logout
        </Button>
      </div>
    </header>
  );
}

export default Header;
