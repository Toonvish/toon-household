/** One contract (`/contracts/list/$contractId`): the day that matters first, then the facts, the papers and the note. */
import {
  UpdateContractRequestSchema,
  calendarDaysBetween,
  contractSuggestedEnd,
  contractTerm,
  type Contract,
} from "@toon/shared";
import { Check, Pencil, Trash2, Undo2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { ActionMenu, Button, ConfirmDialog, Dialog, Input, useToast } from "@/components/ui";
import { iconButtonClasses } from "@/components/ui/IconButton";
import { cn } from "@/lib/cn";
import { formatCurrency, formatDateLong, formatDayMonthLong } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { AppLink, useAppNavigate, useRouteParam } from "@/lib/nav";
import { useCanMutate } from "@/lib/session";
import { validate } from "@/lib/validation";
import { EntryPlaceholder, Facts } from "@/modules/contracts/components/Shared";
import { PhotoStrip } from "@/modules/contracts/components/PhotoStrip";
import { monthsLabel, noticeLabel } from "@/modules/contracts/lib/display";
import { useContracts, useDeleteContract, useUpdateContract } from "@/modules/contracts/lib/queries";

export function ContractPage() {
  const t = useT();
  const toast = useToast();
  const navigate = useAppNavigate();
  const contractId = useRouteParam("contractId") ?? "";
  const { householdId, today, query } = useContracts();
  const { canMutate, reason } = useCanMutate();
  const update = useUpdateContract(householdId, contractId);
  const remove = useDeleteContract(householdId);
  const [asking, setAsking] = useState<"end" | "delete" | null>(null);
  const back = { to: "/contracts/list", label: t("contracts.common.back") };
  const contract = query.data?.contracts.find((entry) => entry.id === contractId);

  if (!contract) {
    return (
      <EntryPlaceholder
        header={{ title: t("contracts.create.contract"), back }}
        isPending={query.isPending || remove.isPending || remove.isSuccess}
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const term = contractTerm(contract, today);
  const onError = (error: unknown) => toast.fromError(error);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader
        title={contract.name}
        back={back}
        actions={
          <>
            <AppLink
              to="/contracts/list/$contractId/edit"
              params={{ contractId }}
              className={iconButtonClasses()}
              aria-label={t("contracts.common.edit")}
              title={t("contracts.common.edit")}
            >
              <Pencil aria-hidden="true" />
            </AppLink>
            <ActionMenu
              triggerVariant="ghost"
              title={contract.name}
              items={[
                contract.endsOn !== null && {
                  label: t("contracts.detail.undoCancelled"),
                  icon: <Undo2 />,
                  disabled: !canMutate,
                  onSelect: () => update.mutate({ endsOn: null }, { onError }),
                },
                {
                  label: t("contracts.common.delete"),
                  icon: <Trash2 />,
                  variant: "danger",
                  disabled: !canMutate,
                  onSelect: () => setAsking("delete"),
                },
              ]}
            />
          </>
        }
      />

      <TermCard contract={contract} today={today} />

      <Facts
        items={[
          [
            t("contracts.detail.costs"),
            contract.amountCents === null
              ? null
              : `${formatCurrency(contract.amountCents)} ${t(`contracts.per.${contract.interval}`)}`,
          ],
          [
            t("contracts.detail.runsUntil"),
            term.state === "renews" && term.termEnd ? formatDateLong(term.termEnd) : null,
          ],
          [
            t("contracts.detail.notice"),
            contract.noticeValue > 0 ? noticeLabel(contract.noticeValue, contract.noticeUnit) : null,
          ],
          [t("contracts.detail.renewal"), term.state === "renews" ? monthsLabel(contract.renewalMonths) : null],
          [t("contracts.detail.provider"), contract.provider],
          [t("contracts.detail.customerNumber"), contract.customerNumber],
          [t("contracts.detail.category"), t(`contracts.category.${contract.category}`)],
        ]}
      />

      <PhotoStrip
        title={t("contracts.detail.photos")}
        photos={contract.photos}
        householdId={householdId}
        owner={{ contractId }}
      />

      {contract.notes ? (
        <section className="flex flex-col gap-1.5 rounded-block bg-surface p-5">
          <h2 className="font-bold">{t("contracts.common.notes")}</h2>
          <p className="whitespace-pre-wrap wrap-anywhere text-fg-body">{contract.notes}</p>
        </section>
      ) : null}

      {contract.endsOn === null && term.state !== "ended" ? (
        <>
          <div className="flex-1" />
          <div className="bar-fade sticky bottom-tabbar z-20">
            <Button
              size="lg"
              fullWidth
              leftIcon={<Check className="size-5" />}
              disabled={!canMutate}
              title={reason}
              onClick={() => setAsking("end")}
            >
              {t("contracts.detail.markCancelled")}
            </Button>
          </div>
        </>
      ) : null}

      {asking === "end" ? (
        <EndDialog
          initial={contractSuggestedEnd(contract, today)}
          pending={update.isPending}
          onClose={() => setAsking(null)}
          onSubmit={(endsOn) => update.mutate({ endsOn }, { onSuccess: () => setAsking(null), onError })}
        />
      ) : null}
      <ConfirmDialog
        open={asking === "delete"}
        onClose={() => setAsking(null)}
        onConfirm={() =>
          remove.mutate(contractId, { onSuccess: () => navigate({ to: "/contracts/list", replace: true }), onError })
        }
        title={t("contracts.detail.deleteTitle", { name: contract.name })}
        description={t("contracts.detail.deleteBody")}
        confirmLabel={t("contracts.common.delete")}
        destructive
      />
    </div>
  );
}

/** The one thing to know about the contract today, in the module's colour while there is something to decide. */
function TermCard({ contract, today }: { contract: Contract; today: string }) {
  const t = useT();
  const { state, termEnd, cancelBy, nextTermEnd } = contractTerm(contract, today);
  const near = (date: string) =>
    date.slice(0, 4) === today.slice(0, 4) ? formatDayMonthLong(date) : formatDateLong(date);

  let label = t("contracts.detail.open");
  let headline: string | null = null;
  let text: string | null = null;
  if (state === "renews" && cancelBy !== null && nextTermEnd !== null) {
    const days = calendarDaysBetween(today, cancelBy);
    label = t("contracts.detail.cancelBy");
    headline = near(cancelBy);
    text = [
      days === 0 ? t("contracts.detail.lastDay") : t("contracts.detail.daysLeft", { count: days }),
      t("contracts.detail.otherwise", { date: formatDateLong(nextTermEnd) }),
    ].join(" ");
  } else if (termEnd !== null) {
    label = t(
      state === "ends" ? "contracts.detail.ends" : `contracts.detail.${state === "ended" ? "ended" : "cancelled"}`,
    );
    headline = near(termEnd);
  } else {
    text =
      contract.noticeValue > 0
        ? t("contracts.detail.openNotice", { notice: noticeLabel(contract.noticeValue, contract.noticeUnit) })
        : t("contracts.detail.openNoNotice");
  }

  return (
    <section
      className={cn(
        "flex flex-col gap-1.5 rounded-block p-5",
        state === "renews" ? "bg-tone text-on-tone" : "bg-tone-soft text-tone-soft-fg",
      )}
    >
      <h2 className={headline ? "eyebrow" : "font-display text-display-lg font-bold"}>{label}</h2>
      {headline ? <p className="font-display text-display-xl font-bold break-words">{headline}</p> : null}
      {text ? <p>{text}</p> : null}
    </section>
  );
}

/** "Ist gekündigt": the last day, from the provider's confirmation. Mounted per use, so it starts from the suggestion. */
function EndDialog({
  initial,
  pending,
  onClose,
  onSubmit,
}: {
  initial: string;
  pending: boolean;
  onClose: () => void;
  onSubmit: (endsOn: string) => void;
}) {
  const t = useT();
  const [date, setDate] = useState(initial);
  const [error, setError] = useState<string | undefined>();

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = validate(UpdateContractRequestSchema, { endsOn: date });
    if (result.ok) onSubmit(date);
    else setError(result.errors.endsOn);
  }

  return (
    <Dialog open onClose={onClose} title={t("contracts.cancelDialog.title")} size="sm">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 pb-2">
        <Input
          type="date"
          label={t("contracts.cancelDialog.date")}
          hint={t("contracts.cancelDialog.body")}
          value={date}
          error={error}
          onChange={(event) => setDate(event.target.value)}
        />
        <Button type="submit" fullWidth loading={pending}>
          {t("contracts.common.save")}
        </Button>
      </form>
    </Dialog>
  );
}
