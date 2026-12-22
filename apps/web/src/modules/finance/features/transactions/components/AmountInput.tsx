/**
 * The amount, huge and centred in the coloured band of the capture form (`/finance/new`, the quick-add sheet) and the
 * edit screen (docs/spec.md §4.5). It takes its colour from the band it stands in.
 *
 * The user never types a `-`: `CreditSwitch` ("Erstattung / Gutschrift", further down the form) flips the sign and this
 * field only shows it. That keeps the numeric keypad purely numeric.
 *
 * Parsing goes through `parseGermanAmount` from `@toon/shared` — the same
 * function the CLI importer's tests exercise — so `"1.234,56"` / `"1234,56"`
 * / `"1234.56"` all resolve to the identical integer cents. Never
 * `parseFloat`.
 */
import { useId, useState } from "react";
import { parseGermanAmount } from "@toon/shared";
import { useT } from "@/lib/i18n";
import { Label } from "@/components/ui/Label";
import { Switch } from "@/components/ui/Switch";

export interface AmountInputProps {
  /** Signed cents, or `null` while the field is empty/unparsable. */
  valueCents: number | null;
  onChange: (cents: number | null) => void;
  error?: string | undefined;
  id?: string;
  /** The form the field belongs to when it stands outside of it (the page's band): Enter still books. */
  form?: string;
  autoFocus?: boolean;
}

/** `12345` -> `"123,45"` (no thousands separator, no currency sign — this is an EDIT buffer, not display text). */
function absoluteToEditText(cents: number): string {
  const sign = cents < 0 ? -1 : 1;
  const absolute = cents * sign;
  const euros = Math.floor(absolute / 100);
  const rest = String(absolute % 100).padStart(2, "0");
  return `${euros},${rest}`;
}

export function AmountInput({ valueCents, onChange, error, id: idProp, form, autoFocus }: AmountInputProps) {
  const t = useT();
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const placeholder = t("finance.transactions.form.amountPlaceholder");
  const describedBy = error ? `${id}-error` : undefined;

  // The text buffer holds only the UNSIGNED amount as typed — the credit
  // toggle is the only thing that ever introduces a minus sign, so retyping
  // never has to fight a sign the user did not enter.
  const [text, setText] = useState(() => (valueCents !== null ? absoluteToEditText(valueCents) : ""));

  /*
   * The last value THIS field handed upwards (toon-finance gotcha 59 at 1715207). When `valueCents`
   * differs from it, the change came from somewhere else, the quick-add sheet clearing itself after a
   * booking or the edit screen prefilling, and the buffer has to follow, or the field shows an amount
   * the form no longer holds. The gap is not cosmetic: after a booking the sheet stays open, so
   * "12,50" sat on screen next to a `null` state and "Buchen" answered "Bitte gib einen Betrag ein"
   * about a number the user could see.
   *
   * Comparing against the last EMITTED value (rather than syncing on every `valueCents` change) is
   * what keeps typing intact: "12," parses to 1200 and a naive sync would rewrite the buffer to
   * "12,00" under the cursor.
   */
  const [emitted, setEmitted] = useState<number | null>(valueCents);
  if (valueCents !== emitted) {
    setEmitted(valueCents);
    setText(valueCents !== null ? absoluteToEditText(valueCents) : "");
  }

  const isCredit = valueCents !== null && valueCents < 0;

  function commit(nextText: string, nextIsCredit: boolean) {
    setText(nextText);
    const parsed = nextText.trim() === "" ? null : parseGermanAmount(nextText);
    const cents = parsed === null ? null : nextIsCredit ? -Math.abs(parsed) : Math.abs(parsed);
    setEmitted(cents);
    onChange(cents);
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="sr-only">
        <Label htmlFor={id} required>
          {t("finance.transactions.form.amount")}
        </Label>
      </div>
      {/* Sign, digits and currency are flex siblings on one baseline, never stacked over each other: the field is as
          wide as what it holds, so the group stays centred and no digit can run under the euro sign (M4 review). */}
      <label
        htmlFor={id}
        className="flex max-w-full min-h-16 cursor-text items-baseline justify-center font-display text-display-4xl font-bold tabular-nums"
      >
        {isCredit ? (
          <span aria-hidden="true" data-amount-sign className="mr-1">
            −
          </span>
        ) : null}
        {/* The hidden copy of the text gives the grid cell its width, and the field fills the cell. */}
        <span className="grid min-w-0 shrink">
          <span
            aria-hidden="true"
            data-amount-sizer
            className="invisible col-start-1 row-start-1 overflow-hidden pr-0.5"
          >
            {text || placeholder}
          </span>
          <input
            id={id}
            form={form}
            inputMode="decimal"
            autoComplete="off"
            autoFocus={autoFocus}
            data-autofocus={autoFocus ? "" : undefined}
            placeholder={placeholder}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            value={text}
            size={1}
            onChange={(event) => commit(event.currentTarget.value, isCredit)}
            className="col-start-1 row-start-1 w-full min-w-0 bg-transparent font-display text-display-4xl font-bold text-current tabular-nums caret-current outline-none placeholder:text-current placeholder:opacity-45"
          />
        </span>
        <span aria-hidden="true" data-amount-currency className="ml-2 shrink-0 text-display-xl">
          €
        </span>
      </label>
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="rounded-control bg-danger-soft px-4 py-2 text-center text-sm font-medium text-danger-soft-fg"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** "Erstattung / Gutschrift": flips the sign of the amount, so it needs one first. */
export function CreditSwitch({ valueCents, onChange }: Pick<AmountInputProps, "valueCents" | "onChange">) {
  const t = useT();
  return (
    <Switch
      checked={valueCents !== null && valueCents < 0}
      disabled={!valueCents}
      onChange={(checked) => {
        if (valueCents !== null) onChange(checked ? -Math.abs(valueCents) : Math.abs(valueCents));
      }}
      label={t("finance.transactions.form.credit")}
      description={t("finance.transactions.form.creditHint")}
    />
  );
}
