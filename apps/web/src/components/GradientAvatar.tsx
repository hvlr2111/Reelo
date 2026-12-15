import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cld } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";

type AvatarSize = "sm" | "md" | "lg";

interface GradientAvatarProps {
  name: string;
  src?: string | null;
  hasNewPost?: boolean;
  size?: AvatarSize;
  className?: string;
}

const sizeClasses: Record<AvatarSize, string> = {
  sm: "size-9",
  md: "size-12",
  lg: "size-20",
};

function getInitials(name: string): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();

  return initials || "?";
}

export function GradientAvatar({
  name,
  src,
  hasNewPost = false,
  size = "md",
  className,
}: GradientAvatarProps) {
  const imageWidth = size === "sm" ? 96 : size === "md" ? 160 : 240;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 rounded-full p-0.5",
        hasNewPost ? "bg-brand-gradient" : "border border-border",
        className,
      )}
    >
      <Avatar
        className={cn(sizeClasses[size], "border-2 border-background")}
        aria-label={name}
      >
        {src && (
          <AvatarImage
            src={cld(src, { width: imageWidth })}
            alt={name}
            loading="lazy"
            width={imageWidth}
            height={imageWidth}
          />
        )}
        <AvatarFallback aria-label={`${name} initials`}>
          {getInitials(name)}
        </AvatarFallback>
      </Avatar>
    </span>
  );
}
