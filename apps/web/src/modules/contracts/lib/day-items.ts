import { contractDeadlines, type ContractOverviewResponse } from "@toon/shared";
import { dayItemsQuery, type DayItem, type DayItemsQuery, type DayRange } from "@/modules/day-items";
import { DEADLINE_ICONS, deadlineDetail, deadlineLink, deadlineTitle } from "./display";
import { contractsOverviewQuery } from "./queries";

/** The deadlines of the range for Heute's "Demnächst"; overdue maintenance is the block's and the Fristen page's. */
export function contractsDayItems({ householdId, from, to }: DayRange): DayItemsQuery {
  return dayItemsQuery(contractsOverviewQuery(householdId), (data: ContractOverviewResponse) =>
    dayItemsOf(data, from, to),
  );
}

export function dayItemsOf(data: ContractOverviewResponse, from: string, to: string): DayItem[] {
  return contractDeadlines(data, from)
    .filter((deadline) => deadline.date >= from && deadline.date <= to)
    .map((deadline) => ({
      id: `contracts:${deadline.id}`,
      date: deadline.date,
      order: "",
      title: deadlineTitle(deadline),
      detail: deadlineDetail(deadline) || undefined,
      icon: DEADLINE_ICONS[deadline.kind],
      ...deadlineLink(deadline),
    }));
}
