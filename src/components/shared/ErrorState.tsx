import { RefreshCcw } from "lucide-react";
import { Button } from "../ui/Button";

type ErrorStateProps = {
  message: string;
  onRetry: () => void;
};

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="rounded-[24px] border border-red-100 bg-white p-6 text-center shadow-ambient">
      <p className="font-body text-sm leading-6 text-red-700">{message}</p>
      <Button className="mt-4" variant="secondary" onClick={onRetry}>
        <RefreshCcw className="h-4 w-4" />
        Retry
      </Button>
    </div>
  );
}
