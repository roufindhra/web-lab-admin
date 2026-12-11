import React from "react";

interface FooterProps {
  companyName: string;
}

const Footer: React.FC<FooterProps> = ({ companyName }) => {
  return (
    <footer className="w-full border-t border-(--md-sys-color-outline-variant) bg-(--md-sys-color-surface) px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center transition-colors sm:px-6">
      <p className="text-xs font-medium text-(--md-sys-color-on-surface) opacity-70">
        &copy; {new Date().getFullYear()} {companyName}. All rights reserved.
      </p>
    </footer>
  );
};

export default Footer;
