import { ChevronRight, CircleUser, LayoutGrid, SlidersHorizontal, Users, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { WEB_MODULES } from "@/modules";
import { enabledWebModules } from "@/modules/enabled";
import type { WebModule } from "@/modules/types";
import { ManageModulesDialog } from "./ManageModulesDialog";
import { ModuleCards } from "./ModuleCards";

/**
 * Alle Module (`/modules`, ADR 0020): every enabled module with one line of status and its sections as shortcuts, the
 * modules one could add, then Gruppen, Profil and the module settings. This page is where a fourth, fifth, tenth module
 * lives; the dock never grows.
 *
 * Session only, like `/settings`: it is on the way to both for a user who has no household yet.
 *
 * Default export: the router loads it with `lazyRouteComponent`.
 */
export function ModulesPage() {
  const t = useT();
  const { activeHousehold, user } = useSession();
  const [manageOpen, setManageOpen] = useState(false);
  const enabled = enabledWebModules(WEB_MODULES, activeHousehold?.modules ?? []);
  const canManage = activeHousehold?.role === "owner" || activeHousehold?.role === "admin";

  return (
    <div className="flex flex-col gap-4 pb-4">
      <ScreenHeader title={t("home.modules.title")} />

      {enabled.length > 0 ? (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {enabled.map((module) => (
            <ModuleTile key={module.id} module={module} />
          ))}
        </ul>
      ) : (
        <EmptyState icon={<LayoutGrid />} title={t("home.empty.title")} description={t("home.empty.body")} />
      )}

      {activeHousehold ? <ModuleCards modules={WEB_MODULES} /> : null}

      <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-block bg-surface">
        <li>
          <AppLink to="/households" className={ROW}>
            <RowContent icon={Users} title={t("common.nav.groups")} detail={activeHousehold?.name} />
          </AppLink>
        </li>
        <li>
          <AppLink to="/settings" className={ROW}>
            <RowContent
              icon={CircleUser}
              title={user?.name ?? t("common.nav.profile")}
              detail={t("home.profile.hint")}
            />
          </AppLink>
        </li>
        {canManage ? (
          <li>
            <button type="button" aria-haspopup="dialog" onClick={() => setManageOpen(true)} className={ROW}>
              <RowContent
                icon={SlidersHorizontal}
                title={t("home.modules.manage")}
                detail={t("home.modules.manageHint")}
              />
            </button>
          </li>
        ) : null}
      </ul>

      {canManage ? (
        <ManageModulesDialog open={manageOpen} onClose={() => setManageOpen(false)} modules={WEB_MODULES} />
      ) : null}
    </div>
  );
}

const ROW =
  "flex min-h-18 w-full items-center gap-4 px-5 py-3 text-left transition-colors duration-150 hover:bg-surface-2";

function RowContent({ icon: Icon, title, detail }: { icon: LucideIcon; title: string; detail?: string | undefined }) {
  return (
    <>
      <Icon aria-hidden="true" className="size-6 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{title}</span>
        {detail ? <span className="block truncate text-sm text-fg-muted">{detail}</span> : null}
      </span>
      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-fg-muted" />
    </>
  );
}

function ModuleTile({ module }: { module: WebModule }) {
  const t = useT();
  const name = t(module.nameKey);
  // The first section IS the module's home, which the tile itself opens.
  const shortcuts = module.sections.slice(1);
  return (
    <li data-tone={module.tone} className="flex flex-col gap-4 rounded-block bg-tone-soft p-4 text-tone-soft-fg">
      <AppLink to={module.basePath} className="flex items-center gap-3.5 rounded-card">
        <span
          aria-hidden="true"
          className="flex size-14 shrink-0 items-center justify-center rounded-card bg-tone text-on-tone"
        >
          <module.icon className="size-7" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-display-md font-bold">{name}</span>
          <span className="block min-h-5 text-sm break-words">
            <module.statusLine />
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="size-5.5 shrink-0" />
      </AppLink>
      {shortcuts.length > 0 ? (
        <nav aria-label={t("home.modules.sections", { name })}>
          <ul className="flex flex-wrap gap-2">
            {shortcuts.map((section) => (
              <li key={section.to}>
                <AppLink
                  to={section.to}
                  className="flex min-h-11 items-center rounded-full bg-current/12 px-4 text-control font-semibold"
                >
                  {t(section.labelKey)}
                </AppLink>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </li>
  );
}

export default ModulesPage;
