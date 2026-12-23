import { UpdateContractRequestSchema, type Contract } from "@toon/shared";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { useToast } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useRouteParam } from "@/lib/nav";
import { useDraftForm } from "@/lib/use-draft-form";
import { EntryPlaceholder } from "@/modules/contracts/components/Shared";
import { contractBody, contractDraft, contractDraftErrors } from "@/modules/contracts/lib/form";
import { useContracts, useUpdateContract } from "@/modules/contracts/lib/queries";
import { ContractForm } from "./ContractForm";

/** Vertrag bearbeiten (`/contracts/list/$contractId/edit`). */
export function EditContractPage() {
  const t = useT();
  const contractId = useRouteParam("contractId") ?? "";
  const { householdId, query } = useContracts();
  const contract = query.data?.contracts.find((entry) => entry.id === contractId);
  const target = { to: "/contracts/list/$contractId", params: { contractId } };
  const header = { title: t("contracts.form.editTitle"), back: { ...target, label: t("contracts.common.back") } };

  if (!contract) {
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
      <EditForm key={contract.id} contract={contract} householdId={householdId} target={target} />
    </div>
  );
}

/** Mounted once the contract is there: the draft starts from it and a refetch never overwrites what was typed. */
function EditForm({
  contract,
  householdId,
  target,
}: {
  contract: Contract;
  householdId: string;
  target: { to: string; params: Record<string, string> };
}) {
  const t = useT();
  const toast = useToast();
  const update = useUpdateContract(householdId, contract.id);
  const form = useDraftForm({
    initial: contractDraft(contract),
    schema: UpdateContractRequestSchema,
    toBody: contractBody,
    check: contractDraftErrors,
    pending: update.isPending,
    send: update.mutate,
    onSaved: () => toast.success(t("contracts.form.saved")),
    destination: () => target,
  });
  return <ContractForm form={form} pending={update.isPending} back={target} />;
}
