import { expect, test } from "bun:test";
import { type Decodable, safeParse } from "./schema.ts";

/** One schema with inputs it takes and inputs it refuses. */
export type SchemaCases = Record<string, { schema: Decodable; ok: readonly unknown[]; bad: readonly unknown[] }>;

/** One test per schema of the table; every one has both outcomes. */
export function testSchemaCases(cases: SchemaCases): void {
  for (const [name, { schema, ok, bad }] of Object.entries(cases)) {
    test(name, () => {
      expect(ok.length).toBeGreaterThan(0);
      expect(bad.length).toBeGreaterThan(0);
      for (const input of ok) expect(safeParse(schema, input).success, `takes ${JSON.stringify(input)}`).toBe(true);
      for (const input of bad) expect(safeParse(schema, input).success, `refuses ${JSON.stringify(input)}`).toBe(false);
    });
  }
}
