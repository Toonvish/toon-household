import type { KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

/** One choice out of two or three, all of them visible: a radio group drawn as one pill. */
export function SegmentedChoice<Value extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
}) {
  function move(event: KeyboardEvent<HTMLDivElement>) {
    const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
    if (!forward && event.key !== "ArrowLeft" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const index = options.findIndex((option) => option.value === value) + (forward ? 1 : -1);
    const nextIndex = (index + options.length) % options.length;
    const next = options[nextIndex];
    if (!next) return;
    onChange(next.value);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[nextIndex]?.focus();
  }

  return (
    <div className="flex flex-col gap-2">
      <span aria-hidden="true" className="text-control font-medium text-fg">
        {label}
      </span>
      <div role="radiogroup" aria-label={label} onKeyDown={move} className="flex gap-1 rounded-full bg-well p-1">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(option.value)}
              className={cn(
                "min-h-12 min-w-0 flex-auto truncate rounded-full px-3 text-control font-semibold transition-colors duration-150",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                active ? "bg-brand text-brand-fg" : "text-fg-body hover:text-fg",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
