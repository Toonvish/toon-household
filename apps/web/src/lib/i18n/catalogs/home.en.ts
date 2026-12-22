/**
 * English — namespace "home". See `home.de.ts` for who owns this file.
 */
import type { LocaleCatalog } from "@toon/shared";
import type { HomeCatalog } from "./home.de.ts";

export const homeEn: LocaleCatalog<HomeCatalog> = {
  "home.nav.label": "Today",
  "home.title": "Today",
  "home.empty.title": "No modules enabled yet",
  "home.empty.body": "Once a module is enabled for this household, it shows up here.",
  "home.modules.availableTitle": "Available modules",
  "home.modules.enable": "Enable",
  "home.modules.memberHint": "Only admins and owners can enable modules.",
  "home.modules.manage": "Manage modules",
  "home.modules.manageDescription": "Modules apply to the whole household. A disabled module keeps its data.",
  "home.modules.disable": "Disable",
  "home.modules.enabledToast": "Module enabled",
  "home.modules.disabledToast": "Module disabled",
  "home.modules.disableConfirmTitle": "Disable module?",
  "home.modules.disableConfirmDescription": "“{name}” disappears for every member of this household. Its data is kept.",
  "home.modules.title": "All modules",
  "home.modules.sections": "Sections of {name}",
  "home.upcoming.title": "Coming up",
  "home.upcoming.today": "Today",
  "home.upcoming.empty": "Nothing is on in the next seven days.",
  "home.create.open": "Add something new",
  "home.create.title": "What's new?",
  "home.household.open": "{name}, group and profile",
  "home.profile.hint": "Language, appearance, sign-in",
  "home.modules.manageHint": "Switch on and off",
  "home.moduleDisabled.toast": "This module is not enabled for this household.",
};
