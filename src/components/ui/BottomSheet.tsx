import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { cn } from "../../lib/utils";

type BottomSheetProps = {
  isOpen: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  className?: string;
};

export function BottomSheet({ isOpen, title, children, onClose, className }: BottomSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const previous = document.activeElement as HTMLElement | null;
    const first = sheetRef.current?.querySelector<HTMLElement>("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
    first?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end bg-coffee-dark/35 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div ref={sheetRef} className={cn("max-h-[88vh] w-full overflow-y-auto rounded-t-[28px] bg-white p-5 shadow-ambient", className)}>
        <div className="mx-auto mb-5 h-1 w-14 rounded-full bg-line" />
        <div className="mb-5 flex items-center justify-between">
          <h2 id="sheet-title" className="font-display text-xl font-semibold text-coffee-dark">
            {title}
          </h2>
          <button className="grid h-10 w-10 place-items-center rounded-full bg-cream-2 text-coffee focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold" onClick={onClose} aria-label="Close panel">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
