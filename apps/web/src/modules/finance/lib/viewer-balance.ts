import { useQuery } from "@tanstack/react-query";
import { useActiveHousehold } from "@/lib/session";
import { balanceQuery, financeParticipantsQuery } from "./queries";

export interface ViewerBalance {
  /** `""` without an active household. */
  householdId: string;
  isParticipant: boolean;
  /** The participants are not known yet. */
  isPending: boolean;
  otherName: string;
  /** Positive: the other one owes the viewer. `undefined` until known, and for a member without a slot. */
  cents: number | undefined;
}

/** The balance as the viewer sees it, for the places outside the module's own gate (Home, Alle Module). */
export function useViewerBalance(): ViewerBalance {
  const { householdId } = useActiveHousehold();
  const id = householdId ?? "";
  const participants = useQuery({ ...financeParticipantsQuery(id), enabled: householdId !== null });
  const viewerSlot = participants.data?.viewerSlot ?? null;
  const isParticipant = viewerSlot !== null;
  const balance = useQuery({ ...balanceQuery(id), enabled: isParticipant });
  return {
    householdId: id,
    isParticipant,
    isPending: householdId !== null && participants.isPending,
    otherName: participants.data?.items.find((item) => item.memberSlot !== viewerSlot)?.displayName ?? "",
    cents: isParticipant ? balance.data?.viewerBalanceCents : undefined,
  };
}
