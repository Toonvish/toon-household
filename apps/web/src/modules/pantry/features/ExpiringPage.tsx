/** Läuft ab (`/pantry/expiring`): the most urgent first; what is due can be ticked off or given another date. */
import { UpdatePantryItemRequestSchema, pantryExpiryGroups, type PantryItem } from "@toon/shared";
import { CalendarClock } from "lucide-react";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { Badge, Button, Dialog, EmptyState, ErrorState, Input, ListRow, Skeleton, useToast } from "@/components/ui";
import { formatDayNear, formatDaysFrom } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useCanMutate } from "@/lib/session";
import { validate } from "@/lib/validation";
import { NewLink } from "@/modules/pantry/components/NewLink";
import { QuickDates } from "@/modules/pantry/components/QuickDates";
import { PLACE_ICONS, amountLabel, placeLabel } from "@/modules/pantry/lib/display";
import { usePantry, useStock, useUpdateItem } from "@/modules/pantry/lib/queries";

const detailOf = (item: PantryItem) => `${amountLabel(item.quantity, item.unit)}, ${placeLabel(item.place)}`;

export function ExpiringPage() {
  const t = useT();
  const { householdId, today, query } = usePantry();
  const { canMutate } = useCanMutate();
  const { finish } = useStock(householdId);
  const [editing, setEditing] = useState<PantryItem | null>(null);
  const { expired, week, month, later } = pantryExpiryGroups(query.data?.items ?? [], today);
  const isEmpty = expired.length + week.length + month.length + later.length === 0;

  const urgent = (item: PantryItem) => (
    <li key={item.id} className="on-surface flex flex-col gap-3 rounded-card bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold break-words hyphens-auto">{item.name}</p>
          <p className="text-sm text-fg-muted">{detailOf(item)}</p>
        </div>
        <Badge variant={item.bestBefore! < today ? "danger" : "warning"} className="shrink-0">
          {formatDaysFrom(item.bestBefore!, today)}
        </Badge>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          className="min-h-11 flex-1"
          aria-label={t("pantry.expiring.useUpFor", { name: item.name })}
          disabled={!canMutate}
          onClick={() => finish(item)}
        >
          {t("pantry.expiring.useUp")}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="min-h-11 flex-1"
          aria-label={t("pantry.expiring.changeDateFor", { name: item.name })}
          disabled={!canMutate}
          onClick={() => setEditing(item)}
        >
          {t("pantry.expiring.changeDate")}
        </Button>
      </div>
    </li>
  );
  const calm = (item: PantryItem) => (
    <li key={item.id}>
      <ListRow
        icon={PLACE_ICONS[item.place]}
        title={item.name}
        detail={detailOf(item)}
        right={<span className="font-semibold whitespace-nowrap">{formatDayNear(item.bestBefore!, today)}</span>}
        to="/pantry/items/$itemId"
        params={{ itemId: item.id }}
      />
    </li>
  );

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader actions={<NewLink />} />
      {query.isPending ? (
        <Skeleton lines={6} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : isEmpty ? (
        <EmptyState
          icon={<CalendarClock />}
          title={t("pantry.expiring.empty.title")}
          description={t("pantry.expiring.empty.body")}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
          <Group title={t("pantry.expiring.expired")}>{expired.map(urgent)}</Group>
          <Group title={t("pantry.expiring.week")}>{week.map(urgent)}</Group>
          <Group title={t("pantry.expiring.month")}>{month.map(calm)}</Group>
          <Group title={t("pantry.expiring.later")}>{later.map(calm)}</Group>
        </div>
      )}
      {editing ? (
        <DateDialog item={editing} householdId={householdId} today={today} onClose={() => setEditing(null)} />
      ) : null}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode[] }) {
  const id = useId();
  if (children.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2.5">
      <h2 id={id} className="px-1 font-display text-display-md font-bold">
        {title}
      </h2>
      <ul className="flex flex-col gap-1.5">{children}</ul>
    </section>
  );
}

/** Another date: frozen after all, or it still looks good. An empty field takes the date away. */
function DateDialog({
  item,
  householdId,
  today,
  onClose,
}: {
  item: PantryItem;
  householdId: string;
  today: string;
  onClose: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const update = useUpdateItem(householdId);
  const [date, setDate] = useState(item.bestBefore ?? "");
  const [error, setError] = useState<string | undefined>();

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = validate(UpdatePantryItemRequestSchema, { bestBefore: date || null });
    if (!result.ok) {
      setError(result.errors.bestBefore);
      return;
    }
    update.mutate({ id: item.id, body: result.data }, { onSuccess: onClose, onError: (e) => toast.fromError(e) });
  }

  return (
    <Dialog open onClose={onClose} title={t("pantry.expiring.dateTitle", { name: item.name })} size="sm">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 pb-2">
        <Input
          type="date"
          aria-label={t("pantry.form.bestBefore")}
          value={date}
          error={error}
          onChange={(event) => setDate(event.target.value)}
        />
        <QuickDates today={today} value={date} onSelect={setDate} />
        <Button type="submit" fullWidth loading={update.isPending}>
          {t("pantry.common.save")}
        </Button>
      </form>
    </Dialog>
  );
}
