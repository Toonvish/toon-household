import { addCalendarDays, addCalendarMonths } from "@toon/shared";
import { Chip } from "@/components/ui";
import { useT } from "@/lib/i18n";

/** "1 Woche, 1 Monat, 3 Monate, 6 Monate" from today: nobody types a date for a bag of leftovers. */
export function QuickDates({
  today,
  value,
  onSelect,
}: {
  today: string;
  value: string;
  onSelect: (date: string) => void;
}) {
  const t = useT();
  const options = [
    { label: t("pantry.quick.week"), date: addCalendarDays(today, 7) },
    { label: t("pantry.quick.month"), date: addCalendarMonths(today, 1) },
    ...[3, 6].map((count) => ({ label: t("pantry.quick.months", { count }), date: addCalendarMonths(today, count) })),
  ];
  return (
    <div role="group" aria-label={t("pantry.quick.label")} className="flex flex-wrap gap-2">
      {options.map(({ label, date }) => (
        <Chip key={date} label={label} selected={value === date} onSelect={() => onSelect(date)} />
      ))}
    </div>
  );
}
