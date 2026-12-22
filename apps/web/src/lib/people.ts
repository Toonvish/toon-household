/**
 * The colour of a person, the same everywhere: their position in the household's member list by join time, one of the
 * six `--person-*` tones (the calendar's rule, `calendarPersonColors` in `@toon/shared`). The classes are LITERALS,
 * because Tailwind finds utilities by scanning the source.
 */
const PERSON_CLASSES = [
  "bg-person-1",
  "bg-person-2",
  "bg-person-3",
  "bg-person-4",
  "bg-person-5",
  "bg-person-6",
] as const;

/** The background utility of a person colour (1-6); anything else falls back to the first. */
export function personColorClass(colorIndex: number): string {
  return PERSON_CLASSES[colorIndex - 1] ?? PERSON_CLASSES[0];
}

interface MemberLike {
  readonly userId: string;
  readonly createdAt: string;
}

/** Members by join time (`createdAt`, then `userId`), each with its colour index. */
export function withPersonColors<T extends MemberLike>(members: readonly T[]): (T & { colorIndex: number })[] {
  return [...members]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.userId.localeCompare(b.userId))
    .map((member, position) => ({ ...member, colorIndex: (position % PERSON_CLASSES.length) + 1 }));
}
