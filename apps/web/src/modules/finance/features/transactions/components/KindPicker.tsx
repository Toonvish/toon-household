/**
 * The most important control of the form (docs/spec.md §4.5): which of the four kinds a booking is, asked as the two
 * questions a person can answer, "Wer hat bezahlt?" and "Für wen?". Every answer is a word, never a colour alone.
 *
 * Four kinds, not six: two pairs of answers have no kind, so an answer that rules the other one out moves it
 * (`kindWithPayer` / `kindWithPurpose` in `../lib/kinds`), and the line below always says in plain German what the
 * selection means, with the amounts recomputed from `@toon/shared`'s `halfForOther` on every keystroke.
 */
import type { TxKindValue } from "@toon/shared";
import { useT } from "@/lib/i18n";
import {
  kindEffectText,
  kindPayer,
  kindPurpose,
  kindWithPayer,
  kindWithPurpose,
  TX_KIND_HINT_KEYS,
  translateKind,
} from "../lib/kinds";
import { SegmentedChoice } from "./SegmentedChoice";

export interface KindPickerProps {
  value: TxKindValue;
  onChange: (kind: TxKindValue) => void;
  /** For the live explain line; without an amount it says what the kind means. */
  amountCents: number | null;
  /** Display name of the other household member; `null` while it is still loading. */
  otherName: string | null;
}

export function KindPicker({ value, onChange, amountCents, otherName }: KindPickerProps) {
  const t = useT();
  const name = otherName ?? "…";

  return (
    <div role="group" aria-label={t("finance.transactions.form.kind")} className="flex flex-col gap-4">
      <SegmentedChoice
        label={t("finance.capture.whoPaid")}
        value={kindPayer(value)}
        options={[
          { value: "me", label: t("finance.capture.me") },
          { value: "other", label: name },
        ]}
        onChange={(payer) => onChange(kindWithPayer(value, payer))}
      />
      <SegmentedChoice
        label={t("finance.capture.forWhom")}
        value={kindPurpose(value)}
        options={[
          { value: "split", label: t("finance.capture.split") },
          { value: "onlyOther", label: t("finance.capture.onlyFor", { name }) },
          { value: "settlement", label: t("finance.transactions.kind.transfer.label") },
        ]}
        onChange={(purpose) => onChange(kindWithPurpose(value, purpose))}
      />
      <p className="-mt-2 px-1 text-sm text-fg-muted" aria-live="polite">
        {amountCents !== null && amountCents !== 0 && otherName !== null
          ? kindEffectText(t, value, amountCents, otherName)
          : translateKind(t, TX_KIND_HINT_KEYS[value], { name })}
      </p>
    </div>
  );
}
