import { Clapperboard } from "lucide-react";
import { cn } from "@/lib/utils";

interface LogoProps {
  iconOnly?: boolean;
  className?: string;
}

export function Logo({ iconOnly = false, className }: LogoProps) {
  if (iconOnly) {
    return (
      <span
        aria-label="Reelo"
        className={cn("inline-flex items-center justify-center", className)}
        role="img"
      >
        <Clapperboard aria-hidden="true" className="size-7 text-primary" />
      </span>
    );
  }

  return (
    <span
      className={cn(
        "text-brand-gradient text-2xl font-extrabold tracking-[-0.06em]",
        className,
      )}
    >
      Reelo
    </span>
  );
}
