import { useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { cn } from "../../lib/utils";

type ExpandableInputProps = {
  label: string;
  placeholder?: string;
  icon?: React.ReactNode;
  expandDirection?: "right" | "left";
  value?: string;
  onChange?: (value: string) => void;
  onOpen?: () => void;
  className?: string;
};

export function ExpandableInput({
  label,
  placeholder,
  icon,
  expandDirection = "right",
  value,
  onChange,
  onOpen,
  className,
}: ExpandableInputProps) {
  const [open, setOpen] = useState(false);
  const [internalValue, setInternalValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const controlled = value !== undefined;
  const currentValue = controlled ? value : internalValue;

  function expand() {
    if (onOpen) {
      onOpen();
      return;
    }
    setOpen(true);
    setTimeout(() => inputRef.current?.focus(), 180);
  }

  function collapse() {
    setOpen(false);
    if (!controlled) setInternalValue("");
    onChange?.("");
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (!controlled) setInternalValue(e.target.value);
    onChange?.(e.target.value);
  }

  function clear() {
    if (!controlled) setInternalValue("");
    onChange?.("");
    inputRef.current?.focus();
  }

  return (
    <div className={cn("relative flex items-center", className)}>
      {/* Expanding shell */}
      <div
        className={cn(
          "absolute top-1/2 -translate-y-1/2 z-[1] flex h-11 items-center overflow-hidden rounded-full border border-line/60 bg-white transition-all duration-[380ms] ease-[cubic-bezier(.4,0,.2,1)]",
          expandDirection === "left" ? "right-0" : "left-0",
          open
            ? "w-64 rounded-2xl border-gold/60 shadow-[0_4px_16px_rgba(58,31,14,0.10)] pointer-events-auto opacity-100"
            : "w-11 pointer-events-none opacity-0"
        )}
        aria-hidden={!open}
      >
        <input
          ref={inputRef}
          type="text"
          value={currentValue}
          onChange={handleChange}
          onKeyDown={(e) => e.key === "Escape" && collapse()}
          placeholder={placeholder ?? `Search ${label.toLowerCase()}…`}
          aria-label={label}
          tabIndex={open ? 0 : -1}
          className={cn(
            "h-full flex-1 bg-transparent font-body text-sm text-ink outline-none placeholder:text-muted/70 transition-opacity duration-[200ms] delay-150",
            expandDirection === "left" ? "pr-12 pl-3" : "pl-12 pr-3",
            open ? "opacity-100" : "opacity-0"
          )}
        />
        {currentValue && (
          <button
            onClick={clear}
            aria-label="Clear"
            tabIndex={open ? 0 : -1}
            className={cn(
              "mr-2 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-cream text-muted transition-all duration-200",
              expandDirection === "left" && "order-first ml-2 mr-0"
            )}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Trigger icon button */}
      <button
        onClick={() => (open ? collapse() : expand())}
        aria-label={open ? `Close ${label}` : `Open ${label}`}
        aria-expanded={open}
        className={cn(
          "relative z-[2] flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full  text-[#f5e6d8] transition-transform duration-[180ms] ease-[cubic-bezier(.34,1.56,.64,1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold active:scale-90",
          open && "scale-90"
        )}
      >
        {icon ?? <Search className="h-[18px] w-[18px]" />}
      </button>
    </div>
  );
}
