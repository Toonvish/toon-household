import { CreateContractDeviceRequestSchema } from "@toon/shared";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { useToast } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useRequiredHouseholdId } from "@/lib/session";
import { useDraftForm } from "@/lib/use-draft-form";
import { deviceBody, deviceDraft, deviceDraftErrors } from "@/modules/contracts/lib/form";
import { useCreateDevice } from "@/modules/contracts/lib/queries";
import { DeviceForm } from "./DeviceForm";

/** Neues Gerät (`/contracts/devices/new`); the saved device opens, where the receipt can be photographed. */
export function NewDevicePage() {
  const t = useT();
  const toast = useToast();
  const create = useCreateDevice(useRequiredHouseholdId());
  const form = useDraftForm({
    initial: deviceDraft(),
    schema: CreateContractDeviceRequestSchema,
    toBody: deviceBody,
    check: deviceDraftErrors,
    pending: create.isPending,
    send: create.mutate,
    onSaved: () => toast.success(t("contracts.deviceForm.saved")),
    destination: (device) => ({ to: "/contracts/devices/$deviceId", params: { deviceId: device.id } }),
  });
  const back = { to: "/contracts/devices" };

  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader title={t("contracts.deviceForm.newTitle")} back={{ ...back, label: t("contracts.common.back") }} />
      <DeviceForm form={form} pending={create.isPending} back={back} />
    </div>
  );
}
