import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, X } from "lucide-react";
import type { ReactNode } from "react";

export function OptionalCheckoutPanel({
  icon,
  title,
  summary,
  isOpen,
  onToggle,
  onClear,
  panelWidth,
  children
}: {
  icon: ReactNode;
  title: string;
  summary: string;
  isOpen: boolean;
  onToggle: () => void;
  onClear?: () => void;
  panelWidth?: number;
  children: ReactNode;
}) {
  return (
    <div
      className={`overflow-hidden rounded-xl border bg-cream-2 transition-colors ${
        isOpen ? "border-coffee/30" : "border-line/70"
      }`}
      style={panelWidth ? { width: panelWidth, maxWidth: "100%" } : undefined}
    >
      <div className="flex items-center gap-2 p-2 pl-2.5">
        <button
          type="button"
          className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-1 text-left transition-colors"
          onClick={onToggle}
          aria-expanded={isOpen}
        >
         {!isOpen ? <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-coffee shadow-sm transition-transform group-active:scale-95">
            { icon }
          </span>: null}
          <span className="min-w-0 flex-1">
            <span className="block font-body text-[13px] font-extrabold leading-tight text-coffee-dark">
              {title}
            </span>
            <span className="mt-0.5 block truncate font-body text-[11px] font-bold leading-tight text-muted">
              {summary}
            </span>
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-coffee/70 transition-transform duration-200 group-hover:text-coffee ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </button>
        {onClear ? (
          <button
            type="button"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted/70 transition-colors hover:bg-white hover:text-coffee focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
            onClick={onClear}
            aria-label={`Clear ${title}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
      <AnimatePresence initial={false}>
        {isOpen ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
          >
            <div className="border-t border-line/60 p-3 pt-2.5">{children}</div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
