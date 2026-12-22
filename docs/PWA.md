# Tracklist web release

## Inventory and decisions

Compared web commit `2739327` to SwiftUI reference `8fd45e6`. The separate Swift repository remains unchanged. This checkout already used GitHub Pages, Firebase email/password, Firestore, a trusted Cloudflare Worker and a six-hour **Coasterpedia** workflow with a Wikidata supplement. It had no manifest or offline shell. The delivered catalog has 4,516 rides and 2,457 park records. Explore derives additional groups from rides without matching source park records.

| Workflow | Swift reference | Previous browser | This release |
| --- | --- | --- | --- |
| Navigation | Five independent navigation stacks and Ranking segments | Sidebar became a dense header on phones | Five bottom tabs, segments, tab-specific search, filters, scroll and park history, sidebar at 741 px and wider |
| First visit | Empty collection and optional sample | Automatically seeded sample | Empty welcome, first ride, import, login and optional preview. Existing guest data retained |
| Ranking | Drag, jump, bulk, unrank, undo | Present | Same operations, 60 rows initially, Show more and keyboard moves |
| Credits | Catalog/manual/batch, filter, group, edit, separate tracks and favorite, combine | Present | Shared index and phone filter sheet, all entry paths retained |
| Comparison | Full-screen queue, rerank, rebuild, pause and resume | Dialog with keyboard shortcuts | Existing comparison engine and saved sessions in responsive dialogs |
| Explore and wishes | Park inventory, search, status and country, separate park/ride wishes | Full text scans, 30 results and re-created inputs | Indexed local search, park hash links, 12 mobile or 30 larger results, saved park and ride actions |
| You | Statistics, preferences, breakdowns, coverage, map and years | Statistics page and Social sidebar | You with Friends and Settings, shared cached statistics and offline map |
| Accounts | Auth, visibility, reports, blocks, deletion, private friends | Same server endpoints | Same UID paths and publication boundary. Real accounts require connectivity for login and Social |
| Backup | Import review, cloud/local history and conflicts | JSON/CSV, pasted tables, HTML, checkpoints | Same formats, ten cloud revisions, stable pending revision across restarts |
| Native presentation | NavigationStack, large titles, sheets, menu and gestures | Dialog and CSS breakpoints | System fonts, Swift canvas/green/lime palette, existing app icon, grouped surfaces, draggable sheet headers, conditional edge back. No native OS stack or background execution guarantee |
| Install and delivery | Xcode build | Browser tab | Relative standalone manifest, Apple icon, iOS guide, real Android prompt when supplied, permanent Settings instructions, opt-out |

Existing DOM modules already share the same collection model across screen sizes. Custom controls and standard dialog, history, pointer and safe-area APIs fit that model. Ionic or Framework7 would introduce a second routing and component lifecycle. The only build bundling is a pinned subset of the Firebase SDK for offline availability. No third-party fonts, photo requests or analytics. Social friends paginate by 25, profile rows by 50 and the block query reads in pages of 50. The private collection is intentionally a complete revision for atomic ordering and recovery.

## Offline behavior

Keep the first launch connected until Explore shows real records and the worker has installed. The first load may download the shell twice while the browser installs the worker. The worker verifies each file, scopes caches by registration URL, excludes catalog payloads and passes through private requests. Versions change with shell or worker bytes. A waiting release prompts the user to close all windows after saving. No forced reload or skipWaiting. Unknown paths on Pages can return 404. Use hash links such as `./#explore`, `./#explore/cp-park-2038`, `./#all` and `./#statistics` under the project directory.

The browser reads a verified IndexedDB snapshot first and checks a small manifest on launch and on foreground events after six hours. Settings can force a check. The 720,927-byte gzip expands to the canonical 7,198,540-byte JSON. Older engines request JSON directly. Schema, digest, dates, counts, identities and links are checked before replacement. Failed checks retain the previous copy. Name, alias, park, place, country, manufacturer, type, category and track labels are normalized once. A bounded one-edit fallback includes adjacent transpositions for queries of at least five characters. No network request is needed for typing.

Guest collections use the original localStorage key and checkpoints. Signed-in saves combine collection, expected revision and operation ID in one local value and mirror it in IndexedDB. Acknowledgement loss is resolved by matching the committed revision. Concurrent writes compare the expected head in a transaction. A conflict requires an explicit choice of cloud, local or merge. Cloud history remains authoritative for acknowledged revisions. New changes retry on startup, resume, reconnect or manual retry. No background sync dependency. Firestore uses its default memory cache. Tracklist maintains its own offline copies and checks server revisions on reconnect. Older Firestore caches are no longer used or automatically cleared.

Browser data can be cleared or evicted. Unsynced guest data and unacknowledged operations cannot survive complete site storage loss. Export JSON before switching from the browser to an installed web app or removing site storage. Logout isolates the UID and keeps recovery copies. Account deletion requests cleanup of account copies. A shared device needs an explicit site-data clear after export and sync. Other sites on the same Pages origin share its storage boundary.

## Performance report

Chromium 156.0.8078.79 on Codex Cloud, 390 × 844 touch emulation, 4× CPU slowdown, same full catalog and 12 sample credits. Both builds used the same benchmark script and loopback hosting with outbound HTTPS blocked. The initial diagnostic before changing search measured 103.2 ms median and 166.5 ms p95 in Explore. The paired rerun below includes throttling during warm reload too. Timings vary under shared CPU load.

| Measurement in ms | Original median | Original p95 | PWA median | PWA p95 |
| --- | ---: | ---: | ---: | ---: |
| Switch Ranking, Credits and Explore, 18 samples | 131.4 | 334.7 | 49.4 | 95.6 |
| Explore ride search, 36 samples | 80.2 | 149.2 | 45.5 | 81.6 |
| Add Ride search, 24 samples | 30.6 | 39.7 | 14.3 | 25.7 |

The script dispatches input and forces layout. It includes filtering and DOM work, and excludes presentation delay. It observed zero catalog requests during interaction in both builds. The earlier implementation repeatedly folded every name, scanned both modes, rebuilt selectors, cloned state and recomputed statistics and map lookups on navigation. Reusing indexes, the input, ownership results and reports, plus limiting rendered rows, lowered these costs.

One warm reload per build measured DOMContentLoaded at 807 ms before and 318 ms after. First contentful paint was 168 ms and 144 ms. The last observed LCP entries during that brief local window were 892 ms and 144 ms. These samples do not establish installed startup, cold network LCP, real INP, ride feedback latency, frame rate or physical mobile targets. Repeat with `npm run benchmark` against a running local build. To compare, serve commit 2739327 from a separate checkout and run the same script with URL pointing to its loopback port.

## Free capacity planning

No hosting migration. The same origin preserves authentication, browser saves, installed scope and existing free Pages deployment. Pages supports HTTPS and hash navigation. Cloudflare Pages would add configurable headers and a separate origin with auth and storage migration costs. Its free build allowance offers little benefit here. Do not enable billing to raise limits.

Planning assumptions per monthly active user are eight sessions, six changed one-chunk saves, ten retained 32 KiB snapshots, about 200 Firestore reads including listener restarts, rule lookups and modest Social use, 18 writes and 12 cleanup deletes. Assume 20 Worker requests, four gzip snapshots and two compressed shell transfers including install, rounded to 4 MB/month per person. A shell is about 1.96 MB raw or 0.52 MB when gzip compressed. These estimates assume compression and warm reuse. They exclude shared maintenance, profile storage, index overhead, retained public revisions, retries and spikes. A 15-minute scheduled sweep starts up to 384 maintenance operations daily even with no users. Measure their reads separately in provider consoles.

| MAU | Pages GB/month | Reads/day | Writes/day | Deletes/day | Private snapshot MiB | Worker requests/day before maintenance |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 15 | 0.06 | 100 | 9 | 6 | 4.7 | 10 |
| 100 | 0.4 | 667 | 60 | 40 | 31 | 67 |
| 1,000 | 4 | 6,667 | 600 | 400 | 313 | 667 |
| 10,000 | 40 | 66,667 | 6,000 | 4,000 | 3,125 | 6,667 |

At this mix the 1 GiB Firestore storage allowance is the first likely constraint, around 3,277 users even before overhead. Then 50,000 reads/day at about 7,500. A big shared profile or ten large histories can exhaust storage earlier. At 10,000 MAU, 14 changed snapshot downloads alone would exceed 100 GB per month. Reads, egress and local storage should be monitored before growth. Avoid hot retry loops and stop cloud-dependent work at quota. Never attach a payment method. Data is self-reported. Authorized users can invent their own credits, but cannot write someone else's logs or directly publish statistics.

Official documentation reviewed via provider-maintained sources:

- [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) list a 1 GB site and 100 GB monthly soft bandwidth ceiling. [GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions) covers free standard runners in public repositories. Keep short artifact retention and paid spending disabled.
- [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) list 100,000 requests/day on Free. [Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/) lists 500 free builds/month, 20,000 files and 25 MiB per file. The existing trusted service also uses a SQLite Durable Object with separate free limits.
- The Cloud network blocked direct access to [Firebase quotas](https://firebase.google.com/docs/firestore/quotas), [Spark pricing](https://firebase.google.com/pricing), [Coasterpedia terms](https://developer.coasterpedia.net/terms/) and [Captain Coaster terms](https://captaincoaster.com/en/terms-conditions). Firebase numbers above are planning assumptions pending live verification, including 20,000 writes and 20,000 deletes daily and 10 GiB/month outbound. No live API key or agreement was tested. The repository’s [source review](catalog-data-strategy.md) records a mass-extraction prohibition for Captain Coaster. The release keeps the existing attributed Coasterpedia and Wikidata feed. A new feed requires explicit API, caching and redistribution permission, free access, documented limits and an ID crosswalk.

## Release, owner actions and rollback

1. In GitHub review the branch checks, including the PR preview artifact and WebKit job. Keep Pages configured for GitHub Actions. Merge only after approval. No DNS change, new domain, signing or Apple account is needed.
2. Confirm the existing Firebase project is Spark without a billing link, Email/Password is enabled and the Pages hostname is authorized. Verify the Worker is on Free with the correct Pages origin. Keep production App Check unenforced. Check API key restrictions, Auth quotas and existing rules as described in SECURITY.md. Compare the two collection-group index overrides in firestore.indexes.json with existing indexes. Preserve unrelated indexes. Review and publish compatible rules separately in Firebase Console after staging, then test an explicitly disposable account. No private data migration is required.
3. Confirm existing Actions secret COASTERPEDIA_API_KEY and variable TRACKLIST_CATALOG_AUTO_UPDATE=true. Only replace a missing or invalid key after checking free terms. Run Refresh public coaster catalog on main with publish off, inspect the report and keep existing IDs. No bootstrap is needed for an initialized checkpoint. Follow CATALOG_SETUP.md for review holds. Enable Actions failure notifications.
4. Revert a faulty app merge via a new reviewed PR. Keep newer catalog files intact. For a bad dataset, turn off the sync variable, restore the four coherent files from the last known good commit, validate and merge. A client with a newer valid snapshot rejects older timestamps. Publish a verified corrected generation with a later changed timestamp to supersede it. Roll back rules separately from the previous approved rules file. Never clear browser queues or overwrite user collections as a rollback step.

## Physical iPhone acceptance

- [ ] Open the Pages project in Safari. Check Share → Add to Home Screen → Open as Web App if offered. Launch from the icon, verify standalone chrome, safe areas and no install banner. Verify dismissal in browser mode.
- [ ] Check light/dark, large text, VoiceOver, reduced motion, keyboard and rotation on a small phone. Test a long ride name, date and notes, tab return, park back, dragging and sheet dismissal.
- [ ] Open Explore online first. In airplane mode relaunch, search aliases, open a park, log and edit a ride and check statistics. Force quit and reopen while offline.
- [ ] Reconnect in the foreground. Check one new credit on a second device. Try simultaneous edits, inspect conflict choices, then verify sign-out isolation and backup recovery.
- [ ] Leave a ride form unsaved while a new build becomes available. Check it stays open. Save, close every Tracklist window and relaunch. Confirm the new shell and saved data. Measure warm startup, cellular LCP, touch latency and scrolling on device.
