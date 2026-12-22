/**
 * The line above a recipe's title: "Hauptspeise · Eintopf".
 *
 * CONTENT, not interface: both parts are tag names read verbatim from `recipeEyebrow()` (`@toon/shared`), never `t()`.
 * A recipe without a course tag renders nothing, not an empty line.
 */
import { recipeEyebrow, type TagKind } from "@toon/shared";
import { cn } from "@/lib/cn";

export interface CourseEyebrowProps {
  tags: ReadonlyArray<{ name: string; kind: TagKind }>;
  className?: string;
}

export function CourseEyebrow({ tags, className }: CourseEyebrowProps) {
  const { course, detail } = recipeEyebrow(tags);
  if (!course) return null;
  return <span className={cn("eyebrow", className)}>{detail ? `${course} · ${detail}` : course}</span>;
}
