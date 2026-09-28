"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

export function SubmitButton({
  children,
  pendingLabel,
  className,
  size = "md",
  variant = "primary",
  onClick,
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
  variant?: "primary" | "secondary" | "ghost" | "danger";
  onClick?: () => void;
}) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={className}
      size={size}
      variant={variant}
      onClick={onClick}
    >
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  );
}
