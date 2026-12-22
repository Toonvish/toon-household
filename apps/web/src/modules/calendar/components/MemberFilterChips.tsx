import type { CalendarMember } from "@toon/shared";
import { Chip } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { MemberChip } from "./MemberChip";

/** `[Alle] [Robin] [Kim]`: one selected at a time; `undefined` is everybody. One line that scrolls. */
export function MemberFilterChips({
  members,
  value,
  onChange,
}: {
  members: ReadonlyArray<CalendarMember>;
  value: string | undefined;
  onChange: (memberId: string | undefined) => void;
}) {
  const t = useT();
  if (members.length < 2) return null;
  return (
    <div
      role="group"
      aria-label={t("calendar.common.filterLabel")}
      className="no-scrollbar bleed-gutter-inset flex gap-2 overflow-x-auto py-0.5"
    >
      <Chip
        label={t("calendar.common.everybody")}
        size="md"
        selected={value === undefined}
        onSelect={() => onChange(undefined)}
        className="shrink-0"
      />
      {members.map((member) => (
        <MemberChip
          key={member.userId}
          member={member}
          selected={value === member.userId}
          onSelect={() => onChange(value === member.userId ? undefined : member.userId)}
        />
      ))}
    </div>
  );
}
