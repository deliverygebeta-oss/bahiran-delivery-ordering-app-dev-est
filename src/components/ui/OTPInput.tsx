import { useRef } from "react";
import { cn } from "../../lib/utils";

type OTPInputProps = {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
};

export function OTPInput({ value, onChange, error }: OTPInputProps) {
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, index) => value[index] || "");

  function setDigit(index: number, digit: string) {
    const clean = digit.replace(/\D/g, "").slice(-1);
    const next = digits.map((entry, entryIndex) => (entryIndex === index ? clean : entry)).join("");
    onChange(next);
    if (clean && index < 5) {
      inputs.current[index + 1]?.focus();
    }
  }

  return (
    <div>
      <div className="grid grid-cols-6 gap-2">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(node) => {
              inputs.current[index] = node;
            }}
            value={digit}
            inputMode="numeric"
            aria-label={`OTP digit ${index + 1}`}
            className={cn(
              "h-12 rounded-xl border bg-cream-2 text-center font-display text-lg font-bold text-coffee-dark outline-none focus:border-gold focus:ring-4 focus:ring-gold/20",
              error ? "border-red-600" : "border-line"
            )}
            maxLength={1}
            onChange={(event) => setDigit(index, event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Backspace" && !digit && index > 0) {
                inputs.current[index - 1]?.focus();
              }
            }}
            onPaste={(event) => {
              event.preventDefault();
              onChange(event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6));
            }}
          />
        ))}
      </div>
      {error ? <p className="mt-2 text-xs font-semibold text-red-700">{error}</p> : null}
    </div>
  );
}
