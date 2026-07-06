import type { ReactNode } from "react";

type EmptyStateProps = {
  title: string;
  message: string;
  action?: ReactNode;
};

export function EmptyState({ title, message, action }: EmptyStateProps) {
  return (
    <div className="rounded-[24px] bg-white p-8 text-center shadow-ambient">
      <div className="mx-auto mb-4 grid h-20 w-20 place-items-center rounded-[28px] bg-[#ffdcbd]">
        <span className="h-10 w-10 rounded-full border-4 border-coffee/25 border-t-coffee" aria-hidden="true" />
      </div>
      <h3 className="font-display text-lg font-bold text-coffee-dark">{title}</h3>
      <p className="mt-2 font-body text-sm leading-6 text-muted">{message}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
