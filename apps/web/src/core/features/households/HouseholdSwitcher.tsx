import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Check, CircleUser, Users } from "lucide-react";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { withPersonColors } from "@/lib/people";
import { useActiveHousehold, useCurrentUser } from "@/lib/session";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { ROLE_LABEL_KEYS } from "./lib/roleLabels";
import { useHouseholdMembers } from "./lib/queries";

export interface HouseholdSwitcherProps {
  /** How many faces the button shows: three on Heute, two on the narrow rail. */
  maxFaces?: number;
  className?: string;
}

/**
 * Who you are here (ADR 0020): the household's people as a button, on Heute and at the foot of the rail. The sheet
 * switches the household and leads to Gruppen and Profil. The one switcher of the app.
 *
 * It must work without any household too: a fresh OAuth sign-up has none, and this is a way to create one.
 */
export function HouseholdSwitcher({ maxFaces = 3, className }: HouseholdSwitcherProps) {
  const t = useT();
  const user = useCurrentUser();
  const { household, households, householdId, setActiveHousehold } = useActiveHousehold();
  const members = useHouseholdMembers(householdId ?? undefined);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const name = household?.name ?? t("household.switcher.noGroup");
  const people = withPersonColors(members.data ?? []);
  // The viewer first: with more people than faces theirs is always there.
  const faces = [...people].sort((a, b) => Number(b.userId === user.id) - Number(a.userId === user.id));

  function go(to: "/households" | "/settings") {
    setOpen(false);
    void navigate({ to });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t("home.household.open", { name })}
        className={cn("flex min-h-11 shrink-0 items-center rounded-full px-1", className)}
      >
        <span className="flex -space-x-1">
          {faces.length > 0 ? (
            faces
              .slice(0, maxFaces)
              .map((member) => (
                <Avatar
                  key={member.userId}
                  name={member.user.name}
                  src={member.user.avatarUrl}
                  colorIndex={member.colorIndex}
                  size="sm"
                  className="size-9 ring-3 ring-bg"
                />
              ))
          ) : (
            <Avatar name={user.name} src={user.avatarUrl} colorIndex={1} className="size-9" />
          )}
        </span>
      </button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t("household.switcher.title")}
        description={t("household.switcher.description")}
        size="sm"
      >
        <ul className="flex flex-col gap-2 pb-4">
          {households.map((entry) => {
            const active = entry.id === householdId;
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => {
                    if (!active) setActiveHousehold(entry.id);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex min-h-16 w-full items-center gap-3 rounded-card px-4 py-2 text-left transition-colors duration-150",
                    active ? "bg-brand-soft text-brand-soft-fg" : "bg-well hover:bg-line",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-semibold">{entry.name}</span>
                      <Badge size="sm" variant={active ? "brand" : "neutral"}>
                        {t(ROLE_LABEL_KEYS[entry.role])}
                      </Badge>
                    </span>
                    <span className="mt-0.5 block truncate text-sm opacity-80">
                      {t("household.count.members", { count: entry.memberCount })}
                    </span>
                  </span>
                  {active ? <Check className="size-5 shrink-0" aria-hidden="true" /> : null}
                </button>
              </li>
            );
          })}
          {households.length === 0 ? (
            <li className="px-3 py-6 text-center text-sm text-fg-muted">{t("household.switcher.empty")}</li>
          ) : null}
        </ul>

        <div className="flex flex-col gap-2">
          <Button
            variant="secondary"
            fullWidth
            leftIcon={<Users className="size-5" />}
            onClick={() => go("/households")}
          >
            {t("household.switcher.manageButton")}
          </Button>
          <Button
            variant="secondary"
            fullWidth
            leftIcon={<CircleUser className="size-5" />}
            onClick={() => go("/settings")}
          >
            {t("common.nav.profile")}
          </Button>
        </div>
      </Dialog>
    </>
  );
}

export default HouseholdSwitcher;
