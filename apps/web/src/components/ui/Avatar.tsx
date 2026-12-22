import { cn } from "@/lib/cn";
import { mediaUrl } from "@/lib/api";
import { initials } from "@/lib/format";
import { personColorClass } from "@/lib/people";

export interface AvatarProps {
  name: string | null | undefined;
  src?: string | null | undefined;
  size?: "2xs" | "xs" | "sm" | "md" | "lg";
  /** Households are squares, people are circles. */
  shape?: "circle" | "square";
  tone?: "brand" | "accent";
  /** A person's own colour (1-6, `lib/people.ts`); wins over `tone`. */
  colorIndex?: number | undefined;
  className?: string;
}

const sizes = {
  "2xs": "size-6 text-micro",
  xs: "size-7 text-xs",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-base",
} as const;

const tones = {
  brand: "bg-tone text-on-tone",
  accent: "bg-accent text-on-tone",
} as const;

/** Picture or initials. Decorative: the name is always written beside it, or on the control around it. */
export function Avatar({
  name,
  src,
  size = "md",
  shape = "circle",
  tone = "brand",
  colorIndex,
  className,
}: AvatarProps) {
  const resolved = mediaUrl(src);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden font-bold select-none",
        shape === "circle" ? "rounded-full" : "rounded-lg",
        colorIndex === undefined ? tones[tone] : cn(personColorClass(colorIndex), "text-person-fg"),
        sizes[size],
        className,
      )}
      aria-hidden="true"
    >
      {resolved ? <img src={resolved} alt="" className="size-full object-cover" loading="lazy" /> : initials(name)}
    </span>
  );
}
