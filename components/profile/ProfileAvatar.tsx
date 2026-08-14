import { cn } from "@/lib/utils";

interface ProfileAvatarProps {
  name: string;
  size?: "md" | "lg";
  className?: string;
}

export function getProfileInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "RK";
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

export function ProfileAvatar({
  name,
  size = "md",
  className,
}: ProfileAvatarProps) {
  return (
    <div
      role="img"
      aria-label={`Avatar ${name}`}
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-background bg-gradient-to-br from-primary to-[#2d9354] font-bold tracking-tight text-primary-foreground shadow-lg",
        size === "lg" ? "h-32 w-32 text-3xl" : "h-24 w-24 text-2xl",
        className,
      )}
    >
      {getProfileInitials(name)}
    </div>
  );
}
