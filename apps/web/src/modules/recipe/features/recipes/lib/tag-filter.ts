import type { Tag } from "@toon/shared";

/**
 * The next `tagIds` after a tap on `tag`. Courses are SINGLE-select because the server AND-combines `tagIds`: a recipe
 * cannot be both "Hauptspeise" and "Dessert", so two selected courses would always find nothing. Free tags add up.
 */
export function toggleTagFilter(
  selected: readonly string[],
  tag: Pick<Tag, "id" | "kind">,
  tags: readonly Pick<Tag, "id" | "kind">[],
): string[] {
  if (selected.includes(tag.id)) return selected.filter((id) => id !== tag.id);
  if (tag.kind !== "course") return [...selected, tag.id];
  const courses = new Set(tags.filter((other) => other.kind === "course").map((other) => other.id));
  return [...selected.filter((id) => !courses.has(id)), tag.id];
}
