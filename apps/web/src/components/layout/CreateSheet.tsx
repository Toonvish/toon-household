import { Suspense } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { WEB_MODULES } from "@/modules";
import { enabledWebModules } from "@/modules/enabled";
import type { WebModule } from "@/modules/types";
import { useShellNav } from "./use-nav-items";

/**
 * "Was kommt dazu?": the one place where anything new starts (ADR 0020). Every enabled module brings its `quickAdd`
 * field and at most four `createActions`; the module you are in comes first.
 */
export function CreateSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const { module: current } = useShellNav();
  const enabledIds = useSession().activeHousehold?.modules ?? [];
  const enabled = enabledWebModules(WEB_MODULES, enabledIds);
  const modules = [...enabled].sort((a, b) => Number(b === current) - Number(a === current));
  const quick = enabled.filter((module) => module.quickAdd !== undefined);

  return (
    <Dialog open={open} onClose={onClose} title={t("home.create.title")}>
      <div className="flex flex-col gap-5 pb-3">
        {quick.map((module) => (
          <QuickAdd key={module.id} module={module} />
        ))}
        {modules.map((module) =>
          module.createActions.length === 0 ? null : (
            <section key={module.id} data-tone={module.tone} aria-labelledby={`create-${module.id}`}>
              <h3 id={`create-${module.id}`} className="eyebrow mb-2 px-1 text-fg-muted">
                {t(module.nameKey)}
              </h3>
              <ul className="flex gap-2">
                {module.createActions.map((action) => (
                  <li key={action.labelKey} className="min-w-0 flex-1">
                    <AppLink
                      to={action.to}
                      search={action.search}
                      onClick={onClose}
                      className="flex h-22 flex-col items-center justify-center gap-2 rounded-card bg-tone px-1 text-control font-semibold text-on-tone transition-transform duration-150 active:scale-[0.97]"
                    >
                      <action.icon className="size-6" aria-hidden="true" />
                      <span className="max-w-full truncate">{t(action.labelKey)}</span>
                    </AppLink>
                  </li>
                ))}
              </ul>
            </section>
          ),
        )}
        {enabled.length === 0 ? <p className="px-1 text-fg-muted">{t("home.empty.body")}</p> : null}
      </div>
    </Dialog>
  );
}

function QuickAdd({ module }: { module: WebModule }) {
  const Component = module.quickAdd;
  if (!Component) return null;
  return (
    <div data-tone={module.tone}>
      <Suspense fallback={<div className="h-20" />}>
        <Component />
      </Suspense>
    </div>
  );
}
