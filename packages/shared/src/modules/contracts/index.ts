/**
 * The contracts module's shared surface (`docs/modules/contracts.md`, ADR 0022): contracts with their deadlines, devices
 * with warranty and maintenance. The rules in `terms.ts` are pure and take the day from the caller: the server never
 * decides today.
 */
export * from "./limits.ts";
export * from "./schemas.ts";
export * from "./terms.ts";
