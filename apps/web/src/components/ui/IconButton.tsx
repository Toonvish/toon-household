import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Spinner } from "./Spinner";

export type IconButtonVariant = "ghost" | "surface" | "brand" | "danger" | "scrim";
export type IconButtonSize = "sm" | "md" | "lg";
export type IconButtonShape = "square" | "circle";

const variants: Record<IconButtonVariant, string> = {
  ghost: "text-current hover:bg-current/10",
  surface: "bg-well text-fg hover:bg-line",
  brand: "bg-brand text-brand-fg hover:bg-brand-hover",
  danger: "text-danger hover:bg-danger-soft",
  /** Dark and round, over a photo. */
  scrim: "bg-dock text-white hover:bg-dock/85",
};

/** 44px is the touch floor; `sm` (40) only inside a row that is itself a target. */
const sizes: Record<IconButtonSize, string> = {
  sm: "size-10 [&_svg]:size-4.5",
  md: "size-11 [&_svg]:size-5",
  lg: "size-14 [&_svg]:size-6",
};

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Required: becomes aria-label + title. Icon-only controls need a name. */
  label: string;
  icon: ReactNode;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  /** `circle` (default); `square` inside a square row. */
  shape?: IconButtonShape;
  loading?: boolean;
}

/** The look of an {@link IconButton} for a link (`AppLink`) that stands beside icon buttons. */
export function iconButtonClasses({
  variant = "ghost",
  size = "md",
  shape = "circle",
}: { variant?: IconButtonVariant; size?: IconButtonSize; shape?: IconButtonShape } = {}): string {
  return cn(
    "inline-flex shrink-0 items-center justify-center transition-colors duration-150",
    shape === "square" ? "rounded-control" : "rounded-full",
    "active:scale-95 disabled:pointer-events-none disabled:opacity-55",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    variants[variant],
    sizes[size],
  );
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    label,
    icon,
    variant = "ghost",
    size = "md",
    shape = "circle",
    loading = false,
    className,
    disabled,
    type = "button",
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      disabled={disabled ?? loading}
      className={cn(iconButtonClasses({ variant, size, shape }), className)}
      {...rest}
    >
      {loading ? <Spinner size="sm" label="" /> : icon}
    </button>
  );
});
