import type { CalendarWasteCategory } from "@toon/shared";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { wasteTextClass } from "@/modules/calendar/lib/people";

/** A bin in the waste type's colour. Decorative: the label is always written. */
export function WasteIcon({ category, className }: { category: CalendarWasteCategory; className?: string }) {
  return <Trash2 aria-hidden="true" className={cn("size-5 shrink-0", wasteTextClass(category), className)} />;
}
