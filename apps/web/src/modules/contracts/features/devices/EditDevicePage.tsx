import { UpdateContractDeviceRequestSchema, type ContractDevice } from "@toon/shared";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { useToast } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useRouteParam } from "@/lib/nav";
import { useDraftForm } from "@/lib/use-draft-form";
import { EntryPlaceholder } from "@/modules/contracts/components/Shared";
import { deviceBody, deviceDraft, deviceDraftErrors } from "@/modules/contracts/lib/form";
import { useContracts, useUpdateDevice } from "@/modules/contracts/lib/queries";
import { DeviceForm } from "./DeviceForm";

/** Gerät bearbeiten (`/contracts/devices/$deviceId/edit`). */
export function EditDevicePage() {
  const t = useT();
  const deviceId = useRouteParam("deviceId") ?? "";
  const { householdId, query } = useContracts();
  const device = query.data?.devices.find((entry) => entry.id === deviceId);
  const target = { to: "/contracts/devices/$deviceId", params: { deviceId } };
  const header = { title: t("contracts.deviceForm.editTitle"), back: { ...target, label: t("contracts.common.back") } };

  if (!device) {
    return (
      <EntryPlaceholder
        header={header}
        isPending={query.isPending}
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }
  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader {...header} />
      <EditForm key={device.id} device={device} householdId={householdId} target={target} />
    </div>
  );
}

/** Mounted once the device is there: the draft starts from it and a refetch never overwrites what was typed. */
function EditForm({
  device,
  householdId,
  target,
}: {
  device: ContractDevice;
  householdId: string;
  target: { to: string; params: Record<string, string> };
}) {
  const t = useT();
  const toast = useToast();
  const update = useUpdateDevice(householdId, device.id);
  const form = useDraftForm({
    initial: deviceDraft(device),
    schema: UpdateContractDeviceRequestSchema,
    toBody: deviceBody,
    check: deviceDraftErrors,
    pending: update.isPending,
    send: update.mutate,
    onSaved: () => toast.success(t("contracts.deviceForm.saved")),
    destination: () => target,
  });
  return <DeviceForm form={form} pending={update.isPending} back={target} />;
}
