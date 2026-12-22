/**
 * Tag chips, built on the shared `Badge` (which picks a legible text colour for a user-chosen hex value), so a tag looks
 * the same everywhere. A COURSE (`kind: "course"`) is the recipe's category rather than one label among many: it wears
 * the module's colour instead of its own.
 *
 * The name is CONTENT, rendered verbatim, never through `t()`.
 */
import type { Tag, TagKind } from "@toon/shared";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui";

export interface TagChipProps {
  tag: Pick<Tag, "name" | "color">;
  kind?: TagKind;
  size?: "sm" | "md";
  className?: string;
}

export function TagChip({ tag, kind = "free", size = "md", className }: TagChipProps) {
  return (
    <Badge
      size={size}
      variant={kind === "course" ? "brand" : "neutral"}
      color={kind === "course" ? undefined : (tag.color ?? undefined)}
      className={className}
    >
      {tag.name}
    </Badge>
  );
}

/** The tag's own colour as a dot, where the name stands as plain text. Decoration: the name says it all. */
export function TagDot({ color, className }: { color: string | null | undefined; className?: string }) {
  if (!color) return null;
  return (
    <span
      aria-hidden="true"
      className={cn("size-3 shrink-0 rounded-full", className)}
      style={{ backgroundColor: color }}
    />
  );
}

export interface TagFilterButtonProps {
  tag: Tag;
  active: boolean;
  onToggle: (tagId: string) => void;
}

/** A filter chip with the tag's colour and recipe count. The state is in `aria-pressed`, never in the colour alone. */
export function TagFilterButton({ tag, active, onToggle }: TagFilterButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => onToggle(tag.id)}
      className={cn(
        "inline-flex min-h-11 max-w-full items-center gap-2 rounded-full px-4 text-control font-semibold transition-colors duration-150",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        active ? "bg-brand text-brand-fg" : "bg-well text-fg-body hover:bg-line",
      )}
    >
      <TagDot color={tag.color} />
      <span className="truncate">{tag.name}</span>
      {typeof tag.recipeCount === "number" ? <span className="tabular-nums opacity-65">{tag.recipeCount}</span> : null}
    </button>
  );
}
