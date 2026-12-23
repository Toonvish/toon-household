/** The contracts module's caps and fixed vocabularies: the API enforces them, the forms mirror them. */
export const CONTRACT_LIMITS = {
  nameMax: 120,
  /** Provider, customer number, model, place and serial number: one line each. */
  lineMax: 120,
  notesMax: 2000,
  /** One million euros, in cents. */
  amountMax: 100_000_000,
  noticeMax: 24,
  /** Renewal, warranty and maintenance rhythm, in months. */
  monthsMax: 120,
  /** Photos of one contract or one device. */
  photosMax: 12,
} as const;

export const CONTRACT_CATEGORIES = [
  "insurance",
  "energy",
  "internet",
  "streaming",
  "membership",
  "housing",
  "vehicle",
  "other",
] as const;

export const CONTRACT_INTERVALS = ["monthly", "quarterly", "halfYearly", "yearly"] as const;

export const CONTRACT_NOTICE_UNITS = ["weeks", "months"] as const;

export const CONTRACT_DEVICE_CATEGORIES = ["appliance", "heating", "safety", "electronics", "tool", "other"] as const;
