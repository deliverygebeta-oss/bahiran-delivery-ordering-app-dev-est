import { LogIn, ShoppingBag, UserRound } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { cn } from "../../lib/utils";

type LoginRequiredPromptProps = {
  title?: string;
  message?: string;
  intent?: "profile" | "checkout";
  onDismiss?: () => void;
  className?: string;
  framed?: boolean;
};

export function LoginRequiredPrompt({
  title = "Sign in to continue",
  message = "Please log in first so we can keep your account, orders, and delivery details connected.",
  intent = "profile",
  onDismiss,
  className,
  framed = true
}: LoginRequiredPromptProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const Icon = intent === "checkout" ? ShoppingBag : UserRound;
  const content = (
    <div className="space-y-5 text-center">
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-coffee/10 text-coffee">
        <Icon className="h-6 w-6" />
      </div>
      <div className="space-y-2">
        <h2 className="font-display text-xl font-bold text-coffee-dark">{title}</h2>
        <p className="font-body text-sm leading-6 text-muted">{message}</p>
      </div>
      <div className="grid gap-3">
        <Button
          type="button"
          fullWidth
          onClick={() => navigate("/login", { state: { from: location.pathname }, replace: false })}
        >
          <LogIn className="h-4 w-4" />
          Log In or Sign Up
        </Button>
        {onDismiss ? (
          <Button type="button" fullWidth variant="secondary" onClick={onDismiss}>
            Keep Browsing
          </Button>
        ) : null}
      </div>
    </div>
  );

  if (!framed) {
    return <div className={className}>{content}</div>;
  }

  return <Card className={cn("p-6", className)}>{content}</Card>;
}
