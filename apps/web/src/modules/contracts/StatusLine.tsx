import { useQuery } from "@tanstack/react-query";
import { todayPlanDate } from "@toon/shared";
import { useT } from "@/lib/i18n";
import { useActiveHousehold } from "@/lib/session";
import { soonDeadlines } from "@/modules/contracts/lib/display";
import { contractsOverviewQuery } from "@/modules/contracts/lib/queries";

/** What is due soon, else how much there is, on Alle Module. Shell-free (manifest graph). */
export function ContractsStatusLine() {
  const t = useT();
  const { householdId } = useActiveHousehold();
  const { data } = useQuery({ ...contractsOverviewQuery(householdId ?? ""), enabled: householdId !== null });
  if (!data) return null;
  const count = soonDeadlines(data, todayPlanDate()).length;
  if (count > 0) return <>{t("contracts.status.deadlines", { count })}</>;
  const parts = [
    data.contracts.length > 0 ? t("contracts.status.contracts", { count: data.contracts.length }) : null,
    data.devices.length > 0 ? t("contracts.status.devices", { count: data.devices.length }) : null,
  ].filter((part) => part !== null);
  return <>{parts.length > 0 ? parts.join(", ") : t("contracts.status.empty")}</>;
}
