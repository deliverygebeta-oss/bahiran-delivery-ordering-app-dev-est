import { cn } from "../../lib/utils";

type SkeletonProps = {
  className?: string;
};

export function Skeleton({ className }: SkeletonProps) {
  return <div className={cn("animate-pulse rounded-2xl bg-gradient-to-r from-cream-3 via-white to-cream-3 bg-[length:220%_100%]", className)} />;
}
