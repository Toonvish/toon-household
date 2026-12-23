/** How contracts, devices and deadlines are named and drawn. Shell-free: the manifest's blocks use it. */
import {
  addCalendarDays,
  contractDeadlines,
  contractTerm,
  type Contract,
  type ContractCategory,
  type ContractDeadline,
  type ContractDeviceCategory,
  type ContractNoticeUnit,
  type ContractOverviewResponse,
} from "@toon/shared";
import {
  AlarmSmoke,
  CalendarX2,
  Car,
  Dumbbell,
  FileText,
  Flame,
  House,
  Laptop,
  Package,
  Router,
  Shield,
  ShieldCheck,
  Tv,
  WashingMachine,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { formatDayNear } from "@/lib/format";
import { translate } from "@/lib/i18n";

/** Up to this many days ahead a deadline is "Jetzt dran". */
export const SOON_DAYS = 30;

export const CATEGORY_ICONS: Record<ContractCategory, LucideIcon> = {
  insurance: Shield,
  energy: Zap,
  internet: Router,
  streaming: Tv,
  membership: Dumbbell,
  housing: House,
  vehicle: Car,
  other: FileText,
};

export const DEVICE_ICONS: Record<ContractDeviceCategory, LucideIcon> = {
  appliance: WashingMachine,
  heating: Flame,
  safety: AlarmSmoke,
  electronics: Laptop,
  tool: Wrench,
  other: Package,
};

export const DEADLINE_ICONS: Record<ContractDeadline["kind"], LucideIcon> = {
  cancel: FileText,
  end: CalendarX2,
  warranty: ShieldCheck,
  maintenance: Wrench,
};

/** "Glasfaser 250 kündigen", "Garantie für Waschmaschine endet", "Filter wechseln". */
export function deadlineTitle({ kind, title }: Pick<ContractDeadline, "kind" | "title">): string {
  return kind === "maintenance" ? title : translate(`contracts.deadline.title.${kind}`, { title });
}

/** The line under it: for maintenance the device, else what the date means. */
export function deadlineDetail({ kind, of }: Pick<ContractDeadline, "kind" | "of">): string {
  return kind === "maintenance" ? (of ?? "") : translate(`contracts.deadline.detail.${kind}`);
}

/** Where a deadline leads. */
export function deadlineLink({ contractId, deviceId }: Pick<ContractDeadline, "contractId" | "deviceId">): {
  to: string;
  params: Record<string, string>;
} {
  return contractId !== null
    ? { to: "/contracts/list/$contractId", params: { contractId } }
    : { to: "/contracts/devices/$deviceId", params: { deviceId: deviceId ?? "" } };
}

/** Overdue and due within `SOON_DAYS`. */
export function soonDeadlines(overview: ContractOverviewResponse, today: string): ContractDeadline[] {
  const until = addCalendarDays(today, SOON_DAYS);
  return contractDeadlines(overview, today).filter((deadline) => deadline.date <= until);
}

/** "3 Monate", "2 Wochen". */
export function noticeLabel(value: number, unit: ContractNoticeUnit): string {
  return translate(unit === "weeks" ? "contracts.common.weeks" : "contracts.common.months", { count: value });
}

export function monthsLabel(count: number): string {
  return translate("contracts.common.months", { count });
}

/** "kündbar bis 31. Dez.", "jederzeit kündbar", "endet am 30. Aug. 2027". */
export function termLabel(contract: Contract, today: string): string {
  const { state, termEnd, cancelBy } = contractTerm(contract, today);
  if (state === "renews" && cancelBy !== null) {
    return translate("contracts.term.cancelBy", { date: formatDayNear(cancelBy, today) });
  }
  if (termEnd === null) return translate("contracts.term.open");
  return translate(state === "ended" ? "contracts.term.endedOn" : "contracts.term.endsOn", {
    date: formatDayNear(termEnd, today),
  });
}
