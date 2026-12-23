# 0023: Share links, a recipe to read and a note to edit without an account (extends D4 and D8, SPEC §2, ADR 0017)

Date: 2026-12-23

## Context

The owner wants to send somebody a recipe who has no account, and a list that everybody with the address can edit together.
Until now "Teilen" on a recipe sent the address of the household's own page, which asks for a login. The one public module
route was the calendar's feed (ADR 0017): `GET` only, below `/api/<id>/feed/`.

## Decision

1. **One core table and service.** `share_links` (`token`, `household_id`, `module_id`, `entity_id`, `created_at`; one row per thing) and
   `ShareLinks` (`apps/api/src/core/services/share/shareLinks.ts`): `get`, `create`, `end`, `sharedIds`, `resolve`. The core knows the link, the
   module decides what it shows and allows. Migration `apps/api/drizzle/0008_share_links.sql`.
2. **The token is the credential**, 32 random bytes in the URL, as the claim, feed and `/uploads` links are. It is stored RAW, unlike the
   feed's hash: every member may see and send the link again, and whoever can read the table can read the shared content in the
   table beside it. It has no expiry; ending it is one tap, and a new link has a new token.
3. **Any member with a confirmed address makes and ends a link**, at `…/<module>/…/:id/share`, for something of their household only (D8).
4. **Public routes below `/api/<id>/shared/:token`**, behind `ApiErrorBoundary` alone, any method. `moduleRoutesLayer` asserts it at build as it does for
   the feed, and `logPathOf` redacts what follows the prefix, and the page `/shared/<id>/<token>`. Every refusal is the same
   `404 not_found`: an unknown or malformed token, one of another module, a module that is switched off.
5. **What a visitor gets is listed field by field** (`SharedRecipeSchema`, `SharedNoteSchema`). A recipe leaves out the household, the author, the
   rating, the household's notes, the free tags and when it was cooked. A new column is private until somebody adds it there.
6. **A recipe is read, a note is edited.** With the link one reads, ticks, adds, changes and removes entries; pinning, archiving, deleting
   and sharing stay with the household. Changes go through the same `Notes` service with the same limits, 1200 an hour per link and address.
7. **The web pages are `/shared/<module>/$token…`**, outside `RequireAuth`, contributed by the manifest field `sharedRoutes` and framed by
   `SharedShell`. They show the same components as the household's pages. Nothing behind a link is cached: `no-store`, `network-only` in the
   service worker, not in the persisted query cache. The app asks search engines not to index it.

## Consequences

- Whoever has the link can pass it on. A note shows no trace of who changed what and has no history: what a visitor removes is gone.
- Two people on one list see each other's changes after at most five seconds (polling). There is no push channel.
- The service worker of an app installed before this release does not know `/shared/…` and shows "Diese Seite gibt es nicht" until it has updated.
- A messenger's preview of the link shows the app's name, not the recipe's: the page is rendered in the browser.
- Another module shares something by adding `sharedRoutes`, a `publicApi` and one `…/share` group; the link itself is done.
