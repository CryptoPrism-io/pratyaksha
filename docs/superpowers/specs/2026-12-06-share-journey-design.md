# Share your journey: badges, share cards, public page, invites, wall

Decided with the owner on 2026-12-06. Branch `feat/share-journey`. Nothing here ships to main without his go-ahead.

## Why
Becoming shows a person their growth, but only to them. The owner wants people to show their wins to others, so
more people see what the app does and try it, and wants sharing rewarded with a badge and in-app perks.

## Goals
- A person can see what they have earned (badges) and feel the journey move.
- A person can share a win as a good-looking card on any social app.
- A person can turn on a public page that shows their journey over time, and optionally appear on a wall of journeys.
- An invite that leads to a new writer rewards both people.

## Non-goals
- Following, feeds, comments, likes, messaging. This is not a social network.
- Sharing rewards that open journal features. Growth still comes from writing.

## Anti-goals (a failure even if it works)
- Any entry text, mood word on a date, Soul Mapping topic or Chat content becoming public.
- Hard days shown to others. Only wins and progress are shareable.
- A public page existing without the person turning it on.
- Karma from sharing counting toward the unlock ladder.

## What counts as a win (owner chose "a mix"; the mix is the builder's call, accepted)
- Milestones the app spots: streaks (7, 14, 30), a moth stage reached, a finished week's flower, entry counts.
- A high, never a comparison: "My most consistent month yet". No percentages, nothing that exposes a low.
- The person's pick: any week's flower as a card, plus one line they type for the card (max 80 characters).
  A card never pulls text from an entry.

## What others see (owner chose a public profile)
- Off until turned on; turning it off removes it at once.
- A handle the person picks (`/u/<handle>`), never their email or real name unless they type it.
- A switch per block: garden, flower colours, moth stage, badges, streak.
- The public garden is drawn in one calm colour (how much they wrote, not how it felt) unless colours are switched on.
- Link only by default. A second switch, off by default, lists them on the wall of journeys.
- The wall shows handle, garden, stage and badges only. No free text, so only handles need checking
  (blocked-word list, a report link, an admin hide).

## Rewards (owner chose 1 and 3)
- Sharing: a badge and cosmetic perks (card frames, flower styles, page themes). Capped; the app cannot prove a post
  went out, so the reward is for making and sending a card, once.
- Invites: when someone joins from a link and writes their first 3 entries, both get a rare badge and a cosmetic set.
  This is the only reward that can be verified.
- No karma for sharing.

## Approaches
1. **Snapshot (chosen).** On publish, the person's app builds a small public copy holding only what they switched on
   (petal counts per week, stage, badges, streak). The server stores that copy; public routes read only it. Public
   code never touches the journal, so it cannot leak an entry. One new table.
2. Live: the server builds the page from the journal per request. Always current, but public code reads private data.
3. Pictures only, no server: ruled out by the public page and the wall.

## Build order
1. Badges and share cards (client only).
2. Public page, handle, snapshot store, link previews (server routes plus one new table).
3. Invites and their rewards.
4. The wall.

Pieces 1 and 2 are built first on this branch. The table is written as a migration file and exercised with a stub
store in tests; it is applied to the live database only with the owner's approval.

## Left to the builder
Badge names and drawings, card layout, exact wording, the cosmetic sets, the blocked-word list.

## Status (2026-12-06)
- Built on this branch: badges, share cards, public page (client and server).
- **Public pages are parked** at the owner's request. The code stays, switched off: the client shows nothing unless a
  device sets `?publicpages=on`, and the server mounts the routes only when `PUBLIC_PAGES=on`. The table has not been
  created. Share cards carry the app's address, not a personal one.
- Not built: invites and their rewards, the wall. Both depend on public pages, so they wait with them.
