import { useQuery } from "@tanstack/react-query";
import { addCalendarDays, todayPlanDate } from "@toon/shared";
import { useT } from "@/lib/i18n";
import { useActiveHousehold } from "@/lib/session";
import { wasteLabel } from "@/modules/calendar/lib/format";
import { agendaRows, occurrencesOn, tonightPickups } from "@/modules/calendar/lib/group";
import { occurrencesQuery } from "@/modules/calendar/lib/queries";

/** What today brings, on Alle Module: the bins for tonight first, else how many entries. Shell-free (manifest graph). */
export function CalendarStatusLine() {
  const t = useT();
  const { householdId } = useActiveHousehold();
  const today = todayPlanDate();
  const query = useQuery({
    ...occurrencesQuery(householdId ?? "", today, addCalendarDays(today, 7)),
    enabled: householdId !== null,
  });
  if (!query.data) return null;
  const tonight = tonightPickups(query.data.items, today);
  if (tonight.length > 0) {
    return <>{`${t("calendar.home.putOut")}: ${tonight.map((category) => wasteLabel(category)).join(", ")}`}</>;
  }
  const count = agendaRows(occurrencesOn(query.data.items, today)).length;
  return <>{count === 0 ? t("calendar.home.nothingToday") : t("calendar.home.today", { count })}</>;
}
