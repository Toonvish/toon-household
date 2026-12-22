import { useT } from "@/lib/i18n";
import { formatCurrency } from "@/modules/finance/lib/format";
import { useViewerBalance } from "@/modules/finance/lib/viewer-balance";

/** "Robin schuldet dir 12,30 €" on Alle Module; nothing for a member without a slot. Shell-free (manifest graph). */
export function FinanceStatusLine() {
  const t = useT();
  const { cents, otherName } = useViewerBalance();
  if (cents === undefined) return null;
  if (cents === 0) return <>{t("finance.today.settled")}</>;
  return (
    <>
      {t(cents > 0 ? "finance.balance.owesYou" : "finance.balance.youOwe", {
        name: otherName,
        amount: formatCurrency(Math.abs(cents)),
      })}
    </>
  );
}
