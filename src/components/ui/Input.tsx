import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Eye, EyeClosed } from "lucide-react";
import { cn } from "../../lib/utils";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string | null;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
};

export function Input({ label, error, leftIcon, rightIcon, className, id, ...props }: InputProps) {
  const inputId = id || props.name || label.replace(/\s+/g, "-").toLowerCase();
  const [isVisible, setIsVisible] = useState(false);
  const isPasswordInput = props.type === "password";

  return (
    <label className="block font-body text-sm font-semibold text-coffee-dark" htmlFor={inputId}>
      <span className="mb-2 block">{label}</span>
      <span className="relative block">
        {leftIcon ? <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">{leftIcon}</span> : null}
        <input
          id={inputId}
          className={cn(
            "h-14 w-full rounded-xl border bg-cream-2 px-4 font-body text-base text-ink outline-none transition placeholder:text-muted/80 focus:border-gold focus:ring-4 focus:ring-gold/20",
            leftIcon && "pl-12",
            rightIcon && "pr-12",
            error ? "border-red-600" : "border-line/80",
            className
          )}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          {...props}
          type={isPasswordInput && isVisible ? "text" : props.type}
        />
        {rightIcon && isPasswordInput ? (
          <button
            type="button"
            tabIndex={-1}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-muted transition-colors hover:text-coffee-dark focus:outline-none"
            onClick={() => setIsVisible(!isVisible)}
            aria-label={isVisible ? "Hide password" : "Show password"}
          >
            {isVisible ? <EyeClosed className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        ) : rightIcon ? (
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted">{rightIcon}</span>
        ) : null}
      </span>
      {error ? (
        <span id={`${inputId}-error`} className="mt-1 block text-xs font-medium text-red-700">
          {error}
        </span>
      ) : null}
    </label>
  );
}
