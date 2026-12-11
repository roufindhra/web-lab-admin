import { NavLink } from "react-router-dom";
import { cn } from "@/utils/cn";

export interface TabItem {
  label: string;
  to: string;
  /** Set true untuk tab index agar tidak ikut aktif di child route. */
  end?: boolean;
}

interface TabsProps {
  items: TabItem[];
  ariaLabel?: string;
  className?: string;
}

export function Tabs({ items, ariaLabel = "Tab navigasi", className }: TabsProps) {
  return (
    <nav aria-label={ariaLabel} className={cn("chrome-tabs", className)}>
      {items.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className="chrome-tab">
          <span className="chrome-tab-outline" aria-hidden="true" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
