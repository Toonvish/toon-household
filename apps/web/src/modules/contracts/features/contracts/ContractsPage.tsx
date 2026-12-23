/** Verträge (`/contracts/list`): every contract by name with its price and its date, cancelled and ended ones below. */
import { CONTRACT_CATEGORIES, contractTerm, type Contract, type ContractCategory } from "@toon/shared";
import { FileText } from "lucide-react";
import { useState } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { Chip, EmptyState, ErrorState, ListRow, Skeleton, buttonClasses } from "@/components/ui";
import { formatCurrency } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { NewLink } from "@/modules/contracts/components/Shared";
import { CATEGORY_ICONS, termLabel } from "@/modules/contracts/lib/display";
import { useContracts } from "@/modules/contracts/lib/queries";

export function ContractsPage() {
  const t = useT();
  const { today, query } = useContracts();
  const [category, setCategory] = useState<ContractCategory | null>(null);
  const all = query.data?.contracts ?? [];
  const used = CONTRACT_CATEGORIES.filter((value) => all.some((contract) => contract.category === value));
  // The last contract of the chosen kind may have gone since.
  const filter = category !== null && used.includes(category) ? category : null;
  const shown = all.filter((contract) => filter === null || contract.category === filter);
  const inState = (...states: string[]) =>
    shown.filter((contract) => states.includes(contractTerm(contract, today).state));

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader actions={<NewLink to="/contracts/list/new" label={t("contracts.form.newTitle")} />} />
      {query.isPending ? (
        <Skeleton lines={6} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : all.length === 0 ? (
        <EmptyState
          icon={<FileText />}
          title={t("contracts.list.empty.title")}
          description={t("contracts.list.empty.body")}
          action={
            <AppLink to="/contracts/list/new" className={buttonClasses()}>
              {t("contracts.deadlines.empty.contract")}
            </AppLink>
          }
        />
      ) : (
        <>
          {used.length > 1 ? (
            <div
              role="group"
              aria-label={t("contracts.list.filter")}
              className="no-scrollbar bleed-gutter-inset flex gap-2 overflow-x-auto"
            >
              <Chip
                className="shrink-0 whitespace-nowrap"
                label={t("contracts.list.all")}
                selected={filter === null}
                onSelect={() => setCategory(null)}
              />
              {used.map((value) => (
                <Chip
                  key={value}
                  className="shrink-0 whitespace-nowrap"
                  label={t(`contracts.category.${value}`)}
                  selected={filter === value}
                  onSelect={() => setCategory(value)}
                />
              ))}
            </div>
          ) : null}
          <ContractList contracts={inState("open", "renews", "ends")} today={today} />
          <ContractList title={t("contracts.list.cancelled")} contracts={inState("cancelled")} today={today} />
          <ContractList title={t("contracts.list.ended")} contracts={inState("ended")} today={today} />
        </>
      )}
    </div>
  );
}

function ContractList({ title, contracts, today }: { title?: string; contracts: readonly Contract[]; today: string }) {
  const t = useT();
  if (contracts.length === 0) return null;
  return (
    <section className="flex flex-col gap-2.5">
      {title ? <h2 className="px-1 pt-1 font-display text-display-md font-bold">{title}</h2> : null}
      <ul className="grid grid-cols-1 gap-1.5 lg:grid-cols-2 lg:gap-2.5">
        {contracts.map((contract) => (
          <li key={contract.id}>
            <ListRow
              icon={CATEGORY_ICONS[contract.category]}
              title={contract.name}
              detail={[contract.provider, termLabel(contract, today)].filter(Boolean).join(" · ")}
              right={
                contract.amountCents !== null ? (
                  <>
                    <span className="block font-bold whitespace-nowrap tabular-nums">
                      {formatCurrency(contract.amountCents)}
                    </span>
                    <span className="block text-sm text-fg-muted">{t(`contracts.per.${contract.interval}`)}</span>
                  </>
                ) : null
              }
              to="/contracts/list/$contractId"
              params={{ contractId: contract.id }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
