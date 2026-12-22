import type { FinanceParticipantResponse } from "@toon/shared";
import { Users } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { useActiveHousehold } from "@/lib/session";
import { PageHeader } from "@/modules/finance/components/PageHeader";

/**
 * What a household member without a finance slot sees on every finance screen (M3 decision 3):
 * who keeps the budget, and for owners/admins the way to the participants in Settings. A
 * screen file (behind the lazy gate), so it may use the module's `PageHeader`.
 */
export function NonParticipantState({ participants }: { participants: readonly FinanceParticipantResponse[] }) {
  const t = useT();
  const { hasRole } = useActiveHousehold();
  const isAdmin = hasRole("admin");
  const first = participants.find((item) => item.memberSlot === 1)?.displayName ?? "";
  const second = participants.find((item) => item.memberSlot === 2)?.displayName ?? "";

  return (
    <>
      <PageHeader />
      <EmptyState
        className="mt-4"
        icon={<Users />}
        title={t("finance.participants.notParticipantTitle")}
        description={
          <>
            {t("finance.participants.notParticipantBody", { first, second })}
            {isAdmin ? <span className="mt-2 block">{t("finance.participants.notParticipantAdminHint")}</span> : null}
          </>
        }
        action={
          isAdmin ? (
            <AppLink to="/settings" className={buttonClasses({ fullWidth: true })}>
              {t("finance.participants.toSettings")}
            </AppLink>
          ) : null
        }
      />
    </>
  );
}

export default NonParticipantState;
