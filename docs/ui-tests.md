# UI tests: quick and full

The browser tests of the Becoming app live in `Pratyaksha/dashboard/tests`. They run against the
production build in `dist/`. Every `/api` call is answered by the test, so no backend, database or
secret is needed.

```bash
cd Pratyaksha/dashboard
VITE_API_BASE_URL="" npm run build   # once; the tests build nothing
npm run test:quick                   # while you work
npm run test:full                    # before every deploy
```

## The suites

| Suite | Config | Port | What it holds |
|---|---|---|---|
| classic | `playwright.config.ts` | 4193 | Unit tests (`tests/unit`), server route tests (`tests/server`), and the classic pages on a matrix of devices (`tests/ui`, `tests/mobile-report.spec.ts`) |
| phone | `tests/thumb/playwright.thumb.config.ts` | 4191 | The phone UI at iPhone 14 size |
| desktop | `tests/desktop/playwright.desktop.config.ts` | 4192 | The new desktop layout at 1440x900, with checks at 1100 and 1280 |

Each suite serves `dist/` on its own port for the run and stops the server afterwards. If a
preview is already listening on that port, the suite uses it and leaves it running.

## What quick covers

`npm run test:quick` runs the tests tagged `@quick`: 14 in the phone suite and 4 in the desktop
suite. It takes about 20 seconds on a laptop. Quick is a subset of full, so a test never exists
only in quick. To add one, give it the tag: `test("...", { tag: "@quick" }, async () => {})`.

| Area | Test |
|---|---|
| Every screen loads with no page error, phone width | `thumb/screens.spec.ts` "every screen loads at phone width with no page error" (Today, Journal, the three Patterns views, Write, Chat, Profile, Login) |
| One light and one dark theme | `thumb/screens.spec.ts` "theme light › /today" and "theme dark › /today" |
| Write and save | `thumb/write.spec.ts` "full analysis shows What I heard..." |
| Offline keep | `thumb/write.spec.ts` "a network abort saves to the device; the Journal backlog counts it" |
| Retry | `thumb/write.spec.ts` "a 4xx error keeps the text and offers Retry"; `thumb/journal.spec.ts` "Retry calls reprocess for each waiting entry..." |
| Journal open | `thumb/journal.spec.ts` "opening a card then starring calls the bookmark endpoint" |
| Journal edit | `desktop/journal.spec.ts` "E opens the edit form and Save calls PATCH /api/entry/:id" |
| Patterns period change | `thumb/patterns.spec.ts` "Previous and Next step through time..." |
| Chat send, stubbed network | `desktop/chat.spec.ts` "sending shows the message and the streamed reply" |
| Profile | `thumb/profile.spec.ts` "downloads the account's entries" |
| Sign-in screens | `desktop/auth-pages.spec.ts` "login shows the Google button and the demo link", "signup sends a visitor to sign in" |
| Sharing | `thumb/share-cards.spec.ts` "this week's flower goes to the share sheet as a picture..." |
| Sign-in seams | `thumb/voice-write.spec.ts` "...saving asks to sign in"; `thumb/share-cards.spec.ts` "signed out... the sheet asks you to sign in" |
| The run itself | `thumb/quiet.spec.ts` "a test run makes no sound and reaches no host but its own" |

## What full covers

`npm run test:full` runs, in this order: classic (the `unit`, `desktop-chrome` and
`mobile-iphone-14` projects, which is what CI has always gated on), phone, desktop. A suite that
fails does not stop the next one. The run ends with one table and exits non-zero if any suite
failed. If `dist/` is missing it stops at once and says so.

The other device projects of the classic suite (Firefox, Safari, iPads, more phones) are not part
of full. Run them with `npm test`, `npm run test:desktop`, `npm run test:ipad` or
`npm run test:mobile`. On a laptop, phones and tablets are emulated in the installed Chrome. A
project whose engine is not installed (Firefox or WebKit on a laptop) reports its tests as
skipped and names the engine; on CI the Playwright image has every engine.

## Parallel runs

- Every test gets its own browser context, so tests share no storage, no session and no offline
  queue. Files and tests run side by side (`fullyParallel`).
- Default: 4 workers locally, 2 on CI.
- To change it: `JOBS=2 npm run test:full`, or `npm run test:full -- --workers 2`. The same works
  for `test:quick` and for any single suite (`JOBS=1 npm run test:phone`).
- Two places keep their order, because their tests share state inside one file:
  the `unit` project (a server spec starts one server whose store its tests change), and
  `tests/mobile-report.spec.ts` (every test adds a row to one report file).
- Output: a failure is printed the moment it happens, with its error and the path of its
  screenshot. When the suite ends, every result is listed sorted by project, file and line, then
  the failed tests again, then the counts. Two runs read the same whatever the worker count.
- The exit code is Playwright's own for a single suite. `test:full` and `test:quick` exit 1 if
  any suite exited non-zero. There are no retries: a test that fails once has failed.

## Silent and sealed

`tests/support/quiet.ts` gives every suite its `test`. Import `test` and `expect` from there (or
from `tests/thumb/helpers`), not from `@playwright/test`.

- **No sound.** Chrome starts with `--mute-audio`. Every page, including ones a test opens with
  `browser.newContext()`, gets a script that turns `speechSynthesis.speak` and
  `HTMLMediaElement.prototype.play` into counters. The app has no speech or audio output today
  (only speech-to-text, which listens); this keeps it silent if that changes.
- **No outside hosts.** Chrome resolves no name but `localhost`. The page loads two analytics
  scripts (Google Tag Manager and Plausible). When those hosts were slow or down, the page's load
  event waited for them and tests timed out in `page.goto`. Test runs also counted as visits.
- **No updater.** The installed Chrome wakes Google's updater at start. The updater outlives the
  browser and holds its output pipes open, and Playwright waits on those pipes. Runs used to sit
  for one to five minutes after the last test. `--disable-updater-scheduler` stops that.

## Waiting

There is no `waitForTimeout` left in the suites. `tests/support/ready.ts` has:

- `settle(page)`: the page has loaded, the app has drawn, nothing is marked busy, and the page is
  still.
- `still(page)`: fonts are in, no animation with an end is running, and the document has not
  changed for 100 ms. Use it after opening a sheet or a chart. `expectLayout` calls it itself.
- `addressesOf(page)`: every address the page has been at. The Journal reads `?date=` and then
  removes it, so "the tap led to that address" is checked against this list, not the final URL.

## Flaky tests fixed

| Test | Cause | Fix |
|---|---|---|
| `thumb/patterns.spec.ts` "tapping a day in Today's week strip...", `thumb/soul.spec.ts` moons, `thumb/voice-patterns.spec.ts` and `desktop/voice-patterns.spec.ts` day pictures | Asserted a URL with `?date=` that the Journal replaces at once | Read the navigation with `addressesOf` |
| `thumb/charts.spec.ts` "<chart> opens full-screen and fits the width" | Measured after a fixed 1.5 s, sometimes mid-animation | `still(page)` before measuring |
| `thumb/nav.spec.ts` "?desktop=classic at 1280px..." | Hard-coded `localhost:4191`; its ten page loads ran into the 45 s limit when loads were slow | Uses the configured base URL; no fixed waits; sealed network |
| `thumb/voice-journal.spec.ts` "the opening is compact..." | Three entries created "now" sorted by the millisecond each was made | Entries are a minute apart |
| `desktop/profile.spec.ts` "signed out: the download is the demo journal..." | Read the count before the journal had loaded | Waits for a number |
| `thumb/soul.spec.ts` moons, `desktop/journal.spec.ts` filters, `desktop/e2e-cross.spec.ts` 3, `desktop/shell-today.spec.ts` above the fold | Failed every Monday: the test data puts extra entries on the Monday of this week, or "this week" has one day in it | Counts follow the weekday; the fold test reads all time |
| Any test, in `page.goto` | The load event waited for analytics hosts | Sealed network (above) |

## Checks removed or merged

Each of these ran a behaviour that another test already runs. Nothing that guards a distinct
behaviour was dropped.

| Removed or merged | Why it was a repeat | Where the behaviour is guarded now |
|---|---|---|
| Unit and server tests in 10 of 11 device projects (1,770 test runs) | They use no browser, so every device project ran the identical code | Project `unit`, once (177 tests) |
| `mobile-report.spec.ts` in 10 of 11 device projects (150 test runs) | Each test opens its own five phone sizes whatever project runs it | Project `desktop-chrome`, once (15 tests) |
| CI job "Accessibility Audit" | It rebuilt the app and ran `tests/ui/responsive.spec.ts` in `desktop-chrome`, which the test job already runs | The classic step of `test:full` |
| `thumb/nav.spec.ts` "tab bar is present on every thumb screen" | Six page loads to assert the tab bar | `thumb/screens.spec.ts` layout tests assert the tab bar on those six screens and one more |
| `thumb/charts.spec.ts` "the list names all ten charts" | Only checked that ten rows exist | The ten "<chart> opens full-screen" tests each find and tap their row; `thumb/voice-patterns.spec.ts` counts ten rows |
| `thumb/journal.spec.ts` "empty journal offers Write" | Same page, same state, same link | `thumb/voice-journal.spec.ts` "an empty journal welcomes..."; the no-`NaN` check moved into it |
| `thumb/soul-mapping.spec.ts` "an everyday prompt stays a quiet sans line" | Opened the same `/write?prompt=` link as another test | `thumb/write.spec.ts` "a prompt from a link shows as a dismissible line..."; the typeface check moved into it |
| `thumb/simulator.spec.ts` "day 16 plus answering every open topic opens Krishna" and "Stop clears the simulation..." | The journey preview is one panel at every width; the desktop file has the same two tests with more asserts | `desktop/simulator.spec.ts`. The phone file keeps what is its own: the control sits above the tab bar, and Start then Next day |
| `thumb/life-blueprint.spec.ts` long walk (three parts, reload) shortened | The Blueprint is one component at every width; the desktop file walks all three parts | `desktop/life-blueprint.spec.ts` end to end. The phone keeps the thumb-reach placement and one answer surviving a reload |
| `desktop/e2e-cross.spec.ts` "1a. a period picked on Today..." | Same flow | `desktop/period.spec.ts` "a period picked on Today is the period of Overview, Summaries and Compare, and the numbers follow" |
| `desktop/e2e-cross.spec.ts` "1c. Today's period does not silently hide entries in Journal..." | Same flow | `desktop/period.spec.ts` "the Journal shows every entry whatever the period"; the "All is pressed" check moved into it |
| `desktop/e2e-cross.spec.ts` "9c. a failed chat reply shows a readable message..." | Same 500 reply, same alert | `desktop/chat.spec.ts` "a failed request shows a plain message and a way to try again"; the no-server-internals check moved into it |
| `desktop/chat.spec.ts` "nothing is purple when signed out" | Looked for class names | `desktop/visual-fixes.spec.ts` "no element on any desktop page is purple or violet" reads computed colours on the same signed-out page |

Kept on purpose: the width loops (1100, 1280, 1440 on desktop; 375 and 390 on the phone) and the
light and dark pairs. Each of those is a check about that width or that theme.

Added: `thumb/quiet.spec.ts` and the "every screen loads" test in `thumb/screens.spec.ts`.

## Before and after

Measured on one laptop (10 cores, installed Chrome), one suite at a time. The laptop was not idle
for either set of numbers: other projects kept its load average between 8 and 22 throughout.

| Suite | Before: tests | Before: time | After: tests | After: time (3 runs) |
|---|---|---|---|---|
| phone | 202 | 9 min 0 s, 3 workers, 3 failed | 198 | 104 s, 86 s, 86 s |
| desktop | 213 | 14 min 12 s, 3 workers, 13 failed | 209 | 74 s, 70 s, 69 s |
| classic, as full runs it (unit, desktop-chrome, mobile-iphone-14) | 406 | not measured | 214 | 75 s, 60 s, 59 s |
| classic, every project (`npm test`) | 2,233 (203 in each of 11 projects) | not measured | 313 (177 unit and server, 15 phone report, 11 in each of 11 device projects) | 158 s |
| **full** (`npm run test:full`) | 821 | over 23 min for phone and desktop alone | 621 | **253 s, 217 s, 215 s**, all passed |
| **quick** (`npm run test:quick`) | did not exist | | 18 | about 20 s |

Notes on the "before" column:

- The failures in the "before" runs were page loads that timed out (the analytics hosts were not
  answering that day) and the flaky tests listed above.
- The "before" desktop run was disturbed near its end: shared helper files were edited while it
  was still running. Its time is a rough figure.
- The old classic suite could not run on this laptop as it stood. It started a dev server on port
  5173, which another project uses here, and eight of its eleven projects need Firefox or WebKit,
  which are not installed. CI ran two of its projects, with one worker and two retries.

Where the time went, from the "before" runs:

| Cause | Size |
|---|---|
| Unit and server tests repeated in every device project | 1,770 of 2,233 classic test runs |
| The phone report repeated in every device project | 150 test runs |
| Fixed waits | 105 `settle()` calls of 0.8 s and 22 more waits of 0.3 to 2 s in the phone and desktop suites, about 2 minutes of sleeping per run; 4 more in the classic suite, each in all 11 projects |
| The load event waiting on analytics hosts | Up to 45 s per test when a host was down; 16 timeouts across the two "before" runs |
| Chrome's updater holding a finished run open | 1 to 5 minutes after the last test, on most runs |
| Workers | 3 for phone and desktop, 1 on CI for classic; now 4 locally and 2 on CI |
| Screenshots of every classic test (`screenshot: "on"`) | Now only on failure |
| Repeats between suites | 11 tests removed or merged (table above) |

## CI

`.github/workflows/ui-tests.yml` runs on every pull request that touches `Pratyaksha/dashboard/**`
and on pushes to main. It builds once and runs `npm run test:full` with 2 workers inside the
Playwright Docker image for the version in `package-lock.json`. The build takes stand-in sign-in
settings, not repository secrets, so pull requests from forks run too. When the run fails, the
`ui-test-failures` artifact holds the screenshots, traces, JSON results and HTML report.
