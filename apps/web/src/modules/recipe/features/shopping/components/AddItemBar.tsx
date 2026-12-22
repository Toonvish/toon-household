/**
 * The add box. One text field that understands amounts: "500g Mehl", "2 Dosen Tomaten",
 * "Klopapier" all work, because the input is parsed with the app's German ingredient
 * parser before it is sent (see ../lib/parse.ts).
 *
 * A pill that floats above the dock (the page owns the sticky wrapper), so adding three things in a row does not mean
 * scrolling back up each time. The field keeps focus after a submit for the same reason (`autoFocus` only acts on MOUNT,
 * hence the ref).
 *
 * What the parser understood stands right above the pill. Without it, "2 Dosen Tomaten" silently becoming
 * `2 Dose Tomaten` is a small mystery.
 */
import { useRef, useState } from "react";
import { formatQuantity, formatShoppingAmount } from "@toon/shared";
import { Button } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { parseShoppingInput, parseShoppingInputBlock } from "../lib/parse";

export interface AddItemBarProps {
  onAdd: (items: ReturnType<typeof parseShoppingInputBlock>) => void;
  disabled?: boolean;
}

export function AddItemBar({ onAdd, disabled = false }: AddItemBarProps) {
  const t = useT();
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  const preview = parseShoppingInput(text);

  const submit = () => {
    // Split on newlines too, so a list pasted out of a chat message arrives as items.
    const items = parseShoppingInputBlock(text);
    if (items.length === 0) return;
    onAdd(items);
    setText("");
    inputRef.current?.focus();
  };

  return (
    <form
      className="flex flex-col items-start gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {preview ? (
        <p className="ml-3 max-w-[calc(100%-1.5rem)] truncate rounded-full bg-tone-soft px-3.5 py-1.5 text-sm text-tone-soft-fg shadow-pop">
          {t("recipe.shopping.addItem.previewLabel")}{" "}
          <span className="font-bold">
            {[
              formatShoppingAmount({ quantity: preview.quantity ?? null, unit: preview.unit ?? null }, formatQuantity),
              preview.name,
            ]
              .filter((part) => part.length > 0)
              .join(" ")}
          </span>
          {preview.note ? ` (${preview.note})` : ""}
        </p>
      ) : null}
      <div className="flex w-full items-center gap-1 rounded-full bg-bg-elevated p-1.5 shadow-pop dark:bg-surface-2 focus-within:outline-2 focus-within:outline-ring">
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={t("recipe.shopping.addItem.placeholderExamples")}
          aria-label={t("recipe.shopping.addItem.ariaLabel")}
          enterKeyHint="done"
          autoComplete="off"
          disabled={disabled}
          className="min-h-12 min-w-0 flex-1 rounded-full bg-transparent pr-1 pl-4 text-base text-fg outline-none placeholder:text-fg-muted disabled:opacity-60"
        />
        <Button type="submit" disabled={disabled || preview === null} className="shrink-0">
          {t("recipe.shopping.action.add")}
        </Button>
      </div>
    </form>
  );
}
