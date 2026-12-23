import { LayoutGrid } from "lucide-react";
import { todayPlanDate } from "@toon/shared";
import { InstallPrompt } from "@/components/layout/InstallPrompt";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { HouseholdSwitcher } from "@/core/features/households/HouseholdSwitcher";
import { formatDayMonthLong, formatWeekdayLong } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useActiveHousehold } from "@/lib/session";
// The registry, read at RENDER time only (CLAUDE.md "No module-level constants over
// WEB_MODULES"); the children take it as a prop and import only the pure helpers.
import { WEB_MODULES } from "@/modules";
import { enabledWebModules } from "@/modules/enabled";
import type { ModuleTone, TodayBlock, WebModule } from "@/modules/types";
import { ModuleCards } from "./ModuleCards";
import { Upcoming } from "./Upcoming";

type Size = TodayBlock["size"];
interface PlacedBlock extends TodayBlock {
  tone: ModuleTone;
  key: string;
}

/** The enabled modules' blocks of one size, in registry order. */
function blocksOf(modules: readonly WebModule[], size: Size): PlacedBlock[] {
  return modules.flatMap((module) =>
    module.todayBlocks
      .filter((block) => block.size === size)
      .map((block) => ({ ...block, tone: module.tone, key: `${module.id}:${block.id}` })),
  );
}

/**
 * Heute (`/`, SPEC D6, §5, ADR 0020): the day, then what every enabled module has to say about it. The modules bring
 * the blocks (`todayBlocks`) and the entries of "Demnächst" (`dayItems`), this page only places them: across, side by
 * side, one line. From `lg` they stand in three columns, the small ones above each other.
 *
 * A block may render `null`, so a wrapper collapses with `empty:hidden` and a lone small block takes the whole row;
 * a third one wraps onto the next.
 *
 * Default export: the router loads it with `lazyRouteComponent`.
 */
export function HomePage() {
  const t = useT();
  const { household } = useActiveHousehold();
  // Midnight passes in an app that stays open for days: read the day on every render.
  const today = todayPlanDate();
  const enabled = enabledWebModules(WEB_MODULES, household?.modules ?? []);

  return (
    <div className="flex flex-col gap-4 pb-4">
      <ScreenHeader
        title={<span className="block text-display-3xl lg:text-display-4xl">{formatWeekdayLong(today)}</span>}
        description={formatDayMonthLong(today)}
        actions={<HouseholdSwitcher className="lg:hidden" />}
      />

      <InstallPrompt />

      {enabled.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-4">
          <Blocks blocks={blocksOf(enabled, "wide")} className="flex flex-col gap-3 lg:*:max-h-130" />
          <div className="flex flex-col gap-3 lg:gap-4">
            <Blocks
              blocks={blocksOf(enabled, "small")}
              className="flex flex-wrap gap-3 empty:hidden *:min-w-36 lg:flex-col lg:gap-4"
            />
            <Blocks blocks={blocksOf(enabled, "row")} className="flex flex-col gap-3 empty:hidden" />
          </div>
          <Upcoming modules={enabled} today={today} />
        </div>
      ) : (
        <EmptyState icon={<LayoutGrid />} title={t("home.empty.title")} description={t("home.empty.body")} />
      )}

      {enabled.length === 0 ? <ModuleCards modules={WEB_MODULES} /> : null}
    </div>
  );
}

function Blocks({ blocks, className }: { blocks: readonly PlacedBlock[]; className: string }) {
  return (
    <div className={className}>
      {blocks.map((block) => (
        <div key={block.key} data-tone={block.tone} className="flex flex-1 *:min-w-0 empty:hidden">
          <block.component />
        </div>
      ))}
    </div>
  );
}

export default HomePage;
