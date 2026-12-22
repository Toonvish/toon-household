import type { CalendarMember } from "@toon/shared";
import { Chip } from "@/components/ui";
import { Avatar } from "@/components/ui/Avatar";

/** A person as a choice: avatar and name in one pill. */
export function MemberChip({
  member,
  selected,
  disabled,
  onSelect,
}: {
  member: CalendarMember;
  selected: boolean;
  disabled?: boolean | undefined;
  onSelect: () => void;
}) {
  return (
    <Chip
      label={member.name}
      size="md"
      leadingIcon={<Avatar name={member.name} colorIndex={member.colorIndex} size="sm" className="-ml-2" />}
      selected={selected}
      disabled={disabled ?? false}
      onSelect={onSelect}
      className="shrink-0"
    />
  );
}
