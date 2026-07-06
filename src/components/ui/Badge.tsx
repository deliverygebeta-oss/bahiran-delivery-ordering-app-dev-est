import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const badgeVariants = cva("inline-flex items-center rounded-full px-3 py-1 font-body text-xs font-bold uppercase tracking-wide", {
  variants: {
    tone: {
      neutral: "bg-cream-3 text-coffee",
      success: "bg-green-100 text-green-800",
      warning: "bg-amber-100 text-amber-800",
      danger: "bg-red-100 text-red-800",
      premium: "bg-[#ffca98] text-coffee"
    }
  },
  defaultVariants: {
    tone: "neutral"
  }
});

type BadgeProps = VariantProps<typeof badgeVariants> & {
  children: string;
  className?: string;
};

export function Badge({ tone, children, className }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)}>{children}</span>;
}
