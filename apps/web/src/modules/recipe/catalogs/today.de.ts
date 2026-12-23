import type { NamespaceCatalog } from "@toon/shared";

/** New German: section tabs, Home blocks, the create sheet, the status line (ADR 0020), the share link (ADR 0023). */
export const todayDe = {
  "recipe.nav.library": "Bibliothek",
  "recipe.nav.plan": "Wochenplan",
  "recipe.create.fromLink": "Von Link",
  "recipe.create.fromPhoto": "Vom Foto",
  "recipe.create.byHand": "Selbst",
  "recipe.create.quickLabel": "Schnell auf die Einkaufsliste",
  "recipe.create.quickPlaceholder": "z. B. 500 g Champignons",
  "recipe.create.quickAdded": "{name} steht auf „{list}“",
  "recipe.today.cook": "Heute kochen",
  "recipe.today.cooked": "Heute gekocht",
  "recipe.today.nothingPlanned": "Noch nichts geplant",
  "recipe.today.planMeal": "Gericht aussuchen",
  "recipe.today.more": { one: "und 1 weiteres Gericht", other: "und {count} weitere Gerichte" },
  "recipe.today.toBuy": { one: "1 Sache einkaufen", other: "{count} Sachen einkaufen" },
  "recipe.today.nothingToBuy": "Nichts einzukaufen",
  "recipe.share.about":
    "Wer den Link hat, kann das Rezept ohne Anmeldung ansehen. Bewertung, Notizen und eure Gruppe bleiben privat.",
  "recipe.status.recipes": { one: "1 Rezept", other: "{count} Rezepte" },
  "recipe.status.toBuy": { one: "1 Sache einzukaufen", other: "{count} Sachen einzukaufen" },
} as const satisfies NamespaceCatalog<"recipe">;

export type TodayCatalog = typeof todayDe;
