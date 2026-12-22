import type { CalendarWastePickup } from "@toon/shared";
import { formatShortDate, wasteLabel } from "@/modules/calendar/lib/format";
import { WasteIcon } from "./WasteIcon";

/** The next pickup per waste type: bin, label, date. */
export function PickupList({ pickups, today }: { pickups: ReadonlyArray<CalendarWastePickup>; today: string }) {
  return (
    <ul className="flex flex-col divide-y divide-line">
      {pickups.map((pickup) => (
        <li key={pickup.category} className="flex min-h-12 min-w-0 items-center gap-3 py-2">
          <WasteIcon category={pickup.category} />
          <span className="min-w-0 flex-1 font-semibold break-words">{wasteLabel(pickup.category, pickup.detail)}</span>
          <span className="shrink-0 text-sm text-fg-muted tabular-nums">{formatShortDate(pickup.date, today)}</span>
        </li>
      ))}
    </ul>
  );
}
