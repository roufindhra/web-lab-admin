import { useState } from "react";
import { Button } from "@/components/ui/Buttons";
import { eksporKampusService } from "@/services";

interface EksporKampusButtonProps {
  slug: string;
}

export function EksporKampusButton({ slug }: EksporKampusButtonProps) {
  const [isExporting, setIsExporting] = useState(false);

  const unduh = async () => {
    setIsExporting(true);

    try {
      const hasil = await eksporKampusService.unduh(slug);
      const url = URL.createObjectURL(hasil.blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = hasil.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      // Error sudah ditampilkan otomatis di modal global.
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Button
      variant="filled"
      onClick={() => void unduh()}
      disabled={isExporting}
    >
      {isExporting ? "Menyiapkan Format Kampus..." : "Ekspor Format Kampus"}
    </Button>
  );
}
