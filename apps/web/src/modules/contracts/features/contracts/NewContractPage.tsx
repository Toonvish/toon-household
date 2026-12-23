import { CreateContractRequestSchema } from "@toon/shared";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { useToast } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useRequiredHouseholdId } from "@/lib/session";
import { useDraftForm } from "@/lib/use-draft-form";
import { contractBody, contractDraft, contractDraftErrors } from "@/modules/contracts/lib/form";
import { useCreateContract } from "@/modules/contracts/lib/queries";
import { ContractForm } from "./ContractForm";

/** Neuer Vertrag (`/contracts/list/new`); the saved contract opens, where its papers can be photographed. */
export function NewContractPage() {
  const t = useT();
  const toast = useToast();
  const create = useCreateContract(useRequiredHouseholdId());
  const form = useDraftForm({
    initial: contractDraft(),
    schema: CreateContractRequestSchema,
    toBody: contractBody,
    check: contractDraftErrors,
    pending: create.isPending,
    send: create.mutate,
    onSaved: () => toast.success(t("contracts.form.saved")),
    destination: (contract) => ({ to: "/contracts/list/$contractId", params: { contractId: contract.id } }),
  });
  const back = { to: "/contracts/list" };

  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader title={t("contracts.form.newTitle")} back={{ ...back, label: t("contracts.common.back") }} />
      <ContractForm form={form} pending={create.isPending} back={back} />
    </div>
  );
}
