/**
 * One icon per built-in category (the slugs of `packages/shared/src/modules/finance/categories.ts`). A category the
 * household added itself has a slug of its own and gets the tag, like a booking without a category.
 */
import {
  ArrowLeftRight,
  Armchair,
  Car,
  Drama,
  Gift,
  Hammer,
  House,
  Landmark,
  type LucideIcon,
  Palette,
  PawPrint,
  PlugZap,
  Plane,
  Repeat,
  ShieldCheck,
  Shirt,
  ShoppingBasket,
  Smartphone,
  SprayCan,
  Tag,
  Utensils,
  Gamepad2,
} from "lucide-react";

const ICONS: Readonly<Record<string, LucideIcon>> = {
  tiere: PawPrint,
  miete: House,
  nebenkosten: PlugZap,
  fixkosten: Repeat,
  versicherung: ShieldCheck,
  steuern_abgaben: Landmark,
  baumarkt: Hammer,
  moebel_wohnen: Armchair,
  elektronik: Smartphone,
  lebensmittel: ShoppingBasket,
  haushalt_kueche: Utensils,
  drogerie: SprayCan,
  kleidung: Shirt,
  spiele_medien: Gamepad2,
  hobby_kreativ: Palette,
  mobilitaet: Car,
  reisen: Plane,
  freizeit: Drama,
  geschenke: Gift,
  ausgleich: ArrowLeftRight,
};

export function categoryIcon(slug: string | null | undefined): LucideIcon {
  return (slug ? ICONS[slug] : undefined) ?? Tag;
}
