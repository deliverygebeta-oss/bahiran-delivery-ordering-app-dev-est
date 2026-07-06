import type { HTMLAttributes } from "react";
import { cn } from "../../lib/utils";

type CardProps = HTMLAttributes<HTMLDivElement> & {
  pressable?: boolean;
};

export function Card({ className, pressable, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-[20px] bg-cream shadow-ambient",
        pressable && "transition hover:-translate-y-0.5 hover:shadow-soft active:scale-[0.99]",
        className
      )}
      {...props}
    />
  );
}
