/** One device (`/contracts/devices/$deviceId`): warranty, maintenance, the facts and the receipt. */
import { contractWarrantyUntil } from "@toon/shared";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { ActionMenu, Badge, ConfirmDialog, useToast } from "@/components/ui";
import { iconButtonClasses } from "@/components/ui/IconButton";
import { formatCurrency, formatDateLong, formatDaysFrom } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { AppLink, useAppNavigate, useRouteParam } from "@/lib/nav";
import { useCanMutate } from "@/lib/session";
import { PhotoStrip } from "@/modules/contracts/components/PhotoStrip";
import { EntryPlaceholder, Facts } from "@/modules/contracts/components/Shared";
import { useContracts, useDeleteDevice } from "@/modules/contracts/lib/queries";
import { MaintenanceSection } from "./MaintenanceSection";

export function DevicePage() {
  const t = useT();
  const toast = useToast();
  const navigate = useAppNavigate();
  const deviceId = useRouteParam("deviceId") ?? "";
  const { householdId, today, query } = useContracts();
  const { canMutate } = useCanMutate();
  const remove = useDeleteDevice(householdId);
  const [confirming, setConfirming] = useState(false);
  const back = { to: "/contracts/devices", label: t("contracts.common.back") };
  const device = query.data?.devices.find((entry) => entry.id === deviceId);

  if (!device) {
    return (
      <EntryPlaceholder
        header={{ title: t("contracts.create.device"), back }}
        isPending={query.isPending || remove.isPending || remove.isSuccess}
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }
  const until = contractWarrantyUntil(device);
  const covered = until !== null && until >= today;

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        title={device.name}
        back={back}
        actions={
          <>
            <AppLink
              to="/contracts/devices/$deviceId/edit"
              params={{ deviceId }}
              className={iconButtonClasses()}
              aria-label={t("contracts.common.edit")}
              title={t("contracts.common.edit")}
            >
              <Pencil aria-hidden="true" />
            </AppLink>
            <ActionMenu
              triggerVariant="ghost"
              title={device.name}
              items={[
                {
                  label: t("contracts.common.delete"),
                  icon: <Trash2 />,
                  variant: "danger",
                  disabled: !canMutate,
                  onSelect: () => setConfirming(true),
                },
              ]}
            />
          </>
        }
      />

      {until !== null ? (
        <section className="on-surface flex flex-wrap items-start justify-between gap-x-3 gap-y-2 rounded-block bg-surface p-5">
          <div className="min-w-0">
            <h2 className="eyebrow">
              {t(covered ? "contracts.device.warrantyUntil" : "contracts.device.warrantyOver")}
            </h2>
            <p className="font-display text-display-lg font-bold">{formatDateLong(until)}</p>
          </div>
          {covered ? <Badge variant="success">{formatDaysFrom(until, today)}</Badge> : null}
        </section>
      ) : null}

      <MaintenanceSection device={device} householdId={householdId} today={today} />

      <Facts
        items={[
          [t("contracts.device.purchasedOn"), device.purchasedOn ? formatDateLong(device.purchasedOn) : null],
          [t("contracts.device.price"), device.priceCents === null ? null : formatCurrency(device.priceCents)],
          [t("contracts.device.location"), device.location],
          [t("contracts.device.model"), device.model],
          [t("contracts.device.serialNumber"), device.serialNumber],
          [t("contracts.device.category"), t(`contracts.deviceCategory.${device.category}`)],
        ]}
      />

      <PhotoStrip
        title={t("contracts.device.photos")}
        photos={device.photos}
        householdId={householdId}
        owner={{ deviceId }}
      />

      {device.notes ? (
        <section className="flex flex-col gap-1.5 rounded-block bg-surface p-5">
          <h2 className="font-bold">{t("contracts.common.notes")}</h2>
          <p className="whitespace-pre-wrap wrap-anywhere text-fg-body">{device.notes}</p>
        </section>
      ) : null}

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() =>
          remove.mutate(deviceId, {
            onSuccess: () => navigate({ to: "/contracts/devices", replace: true }),
            onError: (error) => toast.fromError(error),
          })
        }
        title={t("contracts.detail.deleteTitle", { name: device.name })}
        description={t("contracts.detail.deleteBody")}
        confirmLabel={t("contracts.common.delete")}
        destructive
      />
    </div>
  );
}
