/** What a device needs regularly: "Erledigt" moves the date on by the rhythm, a tap on the text edits it. */
import {
  CONTRACT_LIMITS,
  CreateContractMaintenanceRequestSchema,
  addCalendarMonths,
  type ContractDevice,
  type ContractMaintenance,
} from "@toon/shared";
import { Plus } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button, Dialog, Input, Select, useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatDayNear } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useCanMutate } from "@/lib/session";
import { apiFieldErrors, validate, type FieldErrors } from "@/lib/validation";
import { withCurrent } from "@/modules/contracts/lib/form";
import { useAddMaintenance, useDeleteMaintenance, useUpdateMaintenance } from "@/modules/contracts/lib/queries";

const RHYTHMS = ["1", "2", "3", "6", "12", "24", "60"];

export function MaintenanceSection({
  device,
  householdId,
  today,
}: {
  device: ContractDevice;
  householdId: string;
  today: string;
}) {
  const t = useT();
  const toast = useToast();
  const headingId = useId();
  const { canMutate } = useCanMutate();
  const update = useUpdateMaintenance(householdId, device.id);
  const [editing, setEditing] = useState<ContractMaintenance | "new" | null>(null);
  const onError = (error: unknown) => toast.fromError(error);

  function done(job: ContractMaintenance) {
    const nextDueOn = addCalendarMonths(today, job.intervalMonths);
    const undo = { id: job.id, body: { nextDueOn: job.nextDueOn, lastDoneOn: job.lastDoneOn } };
    update.mutate(
      { id: job.id, body: { lastDoneOn: today, nextDueOn } },
      {
        onSuccess: () =>
          toast.toast({
            title: t("contracts.device.doneToast", { date: formatDayNear(nextDueOn, today) }),
            variant: "success",
            action: { label: t("contracts.device.undo"), onClick: () => update.mutate(undo, { onError }) },
          }),
        onError,
      },
    );
  }

  return (
    <section aria-labelledby={headingId} className="on-surface flex flex-col gap-3 rounded-block bg-surface p-5">
      <h2 id={headingId} className="font-bold">
        {t("contracts.device.maintenance")}
      </h2>
      {device.maintenance.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {device.maintenance.map((job) => {
            const due = job.nextDueOn <= today;
            return (
              <li key={job.id} className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEditing(job)}
                  className="min-h-11 min-w-0 flex-1 rounded-control text-left focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="block font-semibold break-words hyphens-auto">{job.title}</span>
                  <span className={cn("block text-sm", due ? "text-warning" : "text-fg-muted")}>
                    {t("contracts.device.everyMonths", { count: job.intervalMonths })}
                    {", "}
                    {t(due ? "contracts.device.due" : "contracts.device.next", {
                      date: formatDayNear(job.nextDueOn, today),
                    })}
                  </span>
                </button>
                <Button
                  variant={due ? "primary" : "secondary"}
                  size="sm"
                  className="min-h-11 shrink-0"
                  aria-label={t("contracts.device.doneFor", { title: job.title })}
                  disabled={!canMutate || update.isPending}
                  onClick={() => done(job)}
                >
                  {t("contracts.device.done")}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <Button
        variant="ghost"
        className="self-start px-0! text-brand-text!"
        leftIcon={<Plus className="size-5" />}
        disabled={!canMutate}
        onClick={() => setEditing("new")}
      >
        {t("contracts.device.addMaintenance")}
      </Button>
      {editing !== null ? (
        <MaintenanceDialog
          job={editing === "new" ? null : editing}
          householdId={householdId}
          deviceId={device.id}
          today={today}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </section>
  );
}

function MaintenanceDialog({
  job,
  householdId,
  deviceId,
  today,
  onClose,
}: {
  job: ContractMaintenance | null;
  householdId: string;
  deviceId: string;
  today: string;
  onClose: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const { canMutate } = useCanMutate();
  const add = useAddMaintenance(householdId, deviceId);
  const update = useUpdateMaintenance(householdId, deviceId);
  const remove = useDeleteMaintenance(householdId, deviceId);
  const [title, setTitle] = useState(job?.title ?? "");
  const [interval, setInterval] = useState(String(job?.intervalMonths ?? 12));
  // Until somebody picks a day, the first date follows the rhythm.
  const [picked, setPicked] = useState<string | null>(job?.nextDueOn ?? null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const nextDueOn = picked ?? addCalendarMonths(today, Number(interval));

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = validate(CreateContractMaintenanceRequestSchema, {
      title,
      intervalMonths: Number(interval),
      nextDueOn,
    });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    const callbacks = { onSuccess: onClose, onError: (error: unknown) => setErrors(apiFieldErrors(error)) };
    if (job) update.mutate({ id: job.id, body: result.data }, callbacks);
    else add.mutate(result.data, callbacks);
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title={t(job ? "contracts.maintenanceDialog.editTitle" : "contracts.maintenanceDialog.newTitle")}
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 pb-2">
        <Input
          label={t("contracts.maintenanceDialog.title")}
          placeholder={t("contracts.maintenanceDialog.placeholder")}
          value={title}
          maxLength={CONTRACT_LIMITS.nameMax}
          autoComplete="off"
          error={errors.title ?? errors._form}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Select
          label={t("contracts.maintenanceDialog.interval")}
          value={interval}
          options={withCurrent(RHYTHMS, interval).map((value) => ({
            value,
            label: t("contracts.device.everyMonths", { count: Number(value) }),
          }))}
          onChange={(event) => setInterval(event.target.value)}
        />
        <Input
          type="date"
          label={t("contracts.maintenanceDialog.nextDueOn")}
          value={nextDueOn}
          error={errors.nextDueOn}
          onChange={(event) => setPicked(event.target.value)}
        />
        <Button type="submit" fullWidth loading={add.isPending || update.isPending} disabled={!canMutate}>
          {t("contracts.common.save")}
        </Button>
        {job ? (
          <Button
            variant="ghost"
            className="text-danger!"
            loading={remove.isPending}
            disabled={!canMutate}
            onClick={() => remove.mutate(job.id, { onSuccess: onClose, onError: (error) => toast.fromError(error) })}
          >
            {t("contracts.common.delete")}
          </Button>
        ) : null}
      </form>
    </Dialog>
  );
}
