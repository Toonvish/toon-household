/** The pantry module's caps and places: the API enforces them, the forms mirror them. */
export const PANTRY_LIMITS = {
  nameMax: 120,
  unitMax: 40,
  noteMax: 300,
  quantityMax: 10_000,
} as const;

/** Where a thing is kept, in display order. */
export const PANTRY_PLACES = ["freezer", "fridge", "pantry", "cellar"] as const;
