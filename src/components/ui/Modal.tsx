import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { cn } from "../../lib/utils";

type ModalProps = {
  isOpen: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  className?: string;
  compact?: boolean;
};

export function Modal({ isOpen, title, children, onClose, className, compact = false }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previous = document.activeElement as HTMLElement | null;
    const focusable = panelRef.current?.querySelector<HTMLElement>("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
    focusable?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }
      const nodes = [...panelRef.current.querySelectorAll<HTMLElement>("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")].filter(
        (node) => !node.hasAttribute("disabled")
      );
      if (!nodes.length) {
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-coffee-dark/35 p-5 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div ref={panelRef} className={cn("w-full max-w-sm rounded-[24px] bg-white p-5 shadow-ambient", className)}>
        <div className={cn("flex items-center justify-between gap-3", compact ? "mb-3" : "mb-4")}>
          <h2 id="modal-title" className={cn("font-display font-bold text-coffee-dark", compact ? "text-lg" : "text-xl")}>
            {title}
          </h2>
          <button
            className={cn(
              "grid place-items-center rounded-full bg-cream-2 text-coffee focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold",
              compact ? "h-8 w-8" : "h-10 w-10"
            )}
            onClick={onClose}
            aria-label="Close modal"
          >
            <X className={compact ? "h-4 w-4" : "h-5 w-5"} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
