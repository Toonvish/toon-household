/** The notes module's caps: the API enforces them, the forms mirror them. */
export const NOTE_LIMITS = {
  titleMax: 120,
  bodyMax: 10_000,
  itemMax: 300,
  /** Entries of one list. */
  itemsMax: 200,
} as const;

/** A free text, or a list to tick off. Fixed at creation. */
export const NOTE_KINDS = ["text", "list"] as const;
