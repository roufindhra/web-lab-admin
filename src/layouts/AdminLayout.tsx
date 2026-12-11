import { Outlet } from "react-router-dom";
import { useState } from "react";
import Header from "./Header";
import Footer from "./Footer";
import Sidebar from "./Sidebar";

export default function AdminLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-(--md-sys-color-surface) text-(--md-sys-color-on-surface) transition-colors">
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          isSidebarOpen={isSidebarOpen}
          onMenuClick={() => setIsSidebarOpen(!isSidebarOpen)}
        />

        <main
          className={`flex-1 bg-(--md-sys-color-surface) p-4 transition-all duration-300 sm:p-6 ${
            isSidebarOpen ? "lg:ml-64" : "ml-0"
          }`}
        >
          <Outlet />
        </main>

        <Footer companyName="Lab Survei Geodesi dan Geometri - UPN Veteran Yogyakarta" />
      </div>
    </div>
  );
}
