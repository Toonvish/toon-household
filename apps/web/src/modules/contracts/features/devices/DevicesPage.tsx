/** Geräte (`/contracts/devices`): every device with its warranty, and a badge when something is due. */
import { addCalendarDays, calendarDaysBetween, contractWarrantyUntil, type ContractDevice } from "@toon/shared";
import { WashingMachine } from "lucide-react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { Badge, EmptyState, ErrorState, ListRow, Skeleton, buttonClasses } from "@/components/ui";
import { formatDayNear } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { NewLink } from "@/modules/contracts/components/Shared";
import { DEVICE_ICONS, SOON_DAYS } from "@/modules/contracts/lib/display";
import { useContracts } from "@/modules/contracts/lib/queries";

export function DevicesPage() {
  const t = useT();
  const { today, query } = useContracts();

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader actions={<NewLink to="/contracts/devices/new" label={t("contracts.deviceForm.newTitle")} />} />
      {query.isPending ? (
        <Skeleton lines={6} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.devices.length === 0 ? (
        <EmptyState
          icon={<WashingMachine />}
          title={t("contracts.devices.empty.title")}
          description={t("contracts.devices.empty.body")}
          action={
            <AppLink to="/contracts/devices/new" className={buttonClasses()}>
              {t("contracts.deadlines.empty.device")}
            </AppLink>
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-1.5 lg:grid-cols-2 lg:gap-2.5">
          {query.data.devices.map((device) => (
            <li key={device.id}>
              <DeviceRow device={device} today={today} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DeviceRow({ device, today }: { device: ContractDevice; today: string }) {
  const t = useT();
  const soon = addCalendarDays(today, SOON_DAYS);
  const until = contractWarrantyUntil(device);
  const maintenanceDue = device.maintenance.some((job) => job.nextDueOn <= soon);
  const warrantyDays = until === null ? null : calendarDaysBetween(today, until);
  const ending = warrantyDays !== null && warrantyDays >= 0 && warrantyDays <= SOON_DAYS;
  const warranty =
    until === null || warrantyDays === null
      ? null
      : warrantyDays < 0
        ? t("contracts.devices.warrantyOver")
        : warrantyDays === 0
          ? t("contracts.devices.warrantyLastDay")
          : ending
            ? t("contracts.devices.warrantySoon", { count: warrantyDays })
            : t("contracts.devices.warrantyUntil", { date: formatDayNear(until, today) });

  return (
    <ListRow
      icon={DEVICE_ICONS[device.category]}
      strong={maintenanceDue || ending}
      title={device.name}
      detail={[device.location, warranty].filter(Boolean).join(" · ")}
      right={maintenanceDue ? <Badge variant="warning">{t("contracts.devices.maintenanceDue")}</Badge> : null}
      to="/contracts/devices/$deviceId"
      params={{ deviceId: device.id }}
    />
  );
}
