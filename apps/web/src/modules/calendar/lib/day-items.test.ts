/** The calendar's lines in Heute's "Demnächst" (`dayItemsOf`): the order, one line per pickup day, open entries only. */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { DEFAULT_LOCALE, type CalendarOccurrence, type CalendarOccurrenceListResponse } from "@toon/shared";
import { setLocaleForTest } from "@/lib/i18n";
import { dayItemsOf } from "./day-items";

beforeAll(() => setLocaleForTest("de"));
afterAll(() => setLocaleForTest(DEFAULT_LOCALE));

const FROM = "2026-12-22";
const TO = "2026-12-28";
const ROBIN = "22222222-2222-4222-8222-222222222222";

let sequence = 0;
function occ(partial: Partial<CalendarOccurrence> & { date: string }): CalendarOccurrence {
  sequence += 1;
  const entryId = partial.entryId ?? `entry-${sequence}`;
  return {
    id: `${entryId}:${partial.date}`,
    entryId,
    kind: "event",
    title: "x",
    category: null,
    categoryDetail: null,
    endDate: partial.date,
    allDay: true,
    startTime: null,
    endTime: null,
    location: null,
    recurring: false,
    memberIds: [],
    assigneeId: null,
    resourceId: null,
    status: "open",
    doneBy: null,
    ...partial,
  };
}

function list(...items: CalendarOccurrence[]): CalendarOccurrenceListResponse {
  return {
    items,
    members: [{ userId: ROBIN, name: "Robin", colorIndex: 2, hasAccount: true }],
  };
}

const pickup = (partial: Partial<CalendarOccurrence> & { date: string }) =>
  occ({ kind: "task", title: null, category: "waste_rest", ...partial });

describe("dayItemsOf", () => {
  test("all-day entries sort before timed ones: `order` is empty, else the start time", () => {
    const items = dayItemsOf(
      list(
        occ({ date: FROM, title: "Urlaub" }),
        occ({
          date: FROM,
          title: "Elternabend",
          allDay: false,
          startTime: "18:30",
          endTime: "20:00",
          memberIds: [ROBIN],
        }),
      ),
      FROM,
      TO,
    );
    expect(items.map((item) => [item.title, item.order, item.detail])).toEqual([
      ["Urlaub", "", undefined],
      ["Elternabend", "18:30", "18:30–20:00 · Robin"],
    ]);
  });

  test("days follow each other, each item carries its day and the way to its occurrence", () => {
    const items = dayItemsOf(
      list(
        occ({ date: "2026-12-24", title: "später", entryId: "b" }),
        occ({ date: "2026-12-23", title: "früher", entryId: "a" }),
      ),
      FROM,
      TO,
    );
    expect(items.map((item) => [item.date, item.title])).toEqual([
      ["2026-12-23", "früher"],
      ["2026-12-24", "später"],
    ]);
    expect(items[0]).toMatchObject({
      to: "/calendar/entries/$entryId",
      params: { entryId: "a" },
      search: { date: "2026-12-23" },
    });
    expect(new Set(items.map((item) => item.id)).size).toBe(2);
    expect(items.every((item) => item.id.startsWith("calendar:"))).toBe(true);
  });

  test("the pickups of a day are one line", () => {
    const items = dayItemsOf(
      list(
        pickup({ date: "2026-12-23" }),
        pickup({ date: "2026-12-23", category: "waste_yellow" }),
        pickup({ date: "2026-12-24", category: "waste_bio" }),
      ),
      FROM,
      TO,
    );
    expect(items.map((item) => [item.date, item.title, item.detail, item.order])).toEqual([
      ["2026-12-23", "Restmüll · Gelber Sack", "Müllabfuhr", ""],
      ["2026-12-24", "Biotonne", "Müllabfuhr", ""],
    ]);
  });

  test("done and skipped entries are left out, also from a day's pickups", () => {
    const items = dayItemsOf(
      list(
        occ({ date: FROM, kind: "task", title: "erledigt", status: "done" }),
        occ({ date: FROM, kind: "task", title: "übersprungen", status: "skipped" }),
        occ({ date: FROM, kind: "task", title: "offen", assigneeId: ROBIN }),
        pickup({ date: "2026-12-23", status: "done" }),
        pickup({ date: "2026-12-23", category: "waste_paper" }),
      ),
      FROM,
      TO,
    );
    expect(items.map((item) => [item.title, item.detail])).toEqual([
      ["offen", "Robin"],
      ["Papiertonne", "Müllabfuhr"],
    ]);
  });

  test("nothing outside the range", () => {
    expect(dayItemsOf(list(occ({ date: "2026-12-29" }), occ({ date: "2026-12-21" })), FROM, TO)).toEqual([]);
  });
});
