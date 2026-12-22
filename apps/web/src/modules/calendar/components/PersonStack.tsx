import { Avatar } from "@/components/ui/Avatar";
import { memberName, type MemberMap } from "@/modules/calendar/lib/people";

const MAX_FACES = 3;

/** The people of an entry as overlapping avatars. Decorative: their names are written in the row's detail. */
export function PersonStack({ ids, members }: { ids: ReadonlyArray<string>; members: MemberMap }) {
  if (ids.length === 0) return null;
  return (
    <span aria-hidden="true" className="flex shrink-0 -space-x-2">
      {ids.slice(0, MAX_FACES).map((id) => (
        <Avatar
          key={id}
          name={memberName(members, id)}
          colorIndex={members.get(id)?.colorIndex ?? 1}
          size="sm"
          className="ring-2 ring-surface"
        />
      ))}
    </span>
  );
}
