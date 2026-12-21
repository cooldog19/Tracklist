# Tracklist contributor guide

## Product and cost boundary

Tracklist ships as a static mobile-first PWA. Work from an up-to-date main on a dedicated branch. Preserve the native repository as a read-only SwiftUI reference. Never require Apple distribution, a card, billing, a permanent development machine, Firebase Blaze, Cloud Functions, paid TTL, paid APIs or paid Cloudflare products. Use standard Ubuntu GitHub runners in this public repository, Pages, Firebase Spark email/password and Firestore, and the existing Workers Free account service. Prefer a pending operation or temporary outage at quota. Never add a production credential to the client, tests, logs or Git.

## Boundaries

- `core.js` owns version 2 collections, v1 imports, credit and track identities, safe links and limits. Keep user IDs distinct from public catalog IDs. Never rewrite personal records on catalog refresh.
- `app.js` owns local collection changes, undo, dialogs and ranking. `features.js` binds Explore, wishes, recovery and accounts. Keep desktop and mobile on these same paths. Comparison, Social and Statistics each have model/view files.
- `catalog.js` indexes immutable generations. `offline.js` verifies the manifest and snapshot and stores them in IndexedDB. `pwa.js` handles tab stacks, hash URLs, installation, settings, gestures and updates. `worker.js` is a template. The build prepends the version and file integrity map. Add assets explicitly in `scripts/public.cjs`. Never cache SDK traffic, tokens or authenticated responses in the worker.
- `cloud.js` adapts Firebase. `sync-model.js` arbitrates revisions and restores operation IDs. Keep the old account paths, transaction checks, bounded history, dirty state, UID isolation and explicit conflict choices. Private documents are separate from the Worker’s sanitized social projection. Review `SECURITY.md` and `NATIVE_SERVICES.md` before changing contracts.
- Preserve the native Ranking, Credits, Explore, Wish List and You tabs on phones. Keep segments, safe areas, keyboard access, readable dark mode, reduced motion and explicit alternatives to gestures. SwiftUI reference files are RootView, Components, CollectionView, ExploreView and StatisticsView. Check 320 px width and tablet side navigation after every layout change.

## Development and verification

Use Node 22+ and Java 17+ in Cloud. Run `npm ci`, then `npm start` for a freshly built loopback server on port 4173. Rebuild after edits and close old controlled tabs when testing a new worker. Do not open index.html from disk. The project URL `/Tracklist/` and root both work locally.

1. Run `npm test`, `npm run build`, `npm run catalog:check`, `npm run security:check` and `node scripts/check-http.cjs --local-only`. Run sequentially because a security test rebuilds dist.
2. Use `npx playwright install --with-deps chromium webkit` on supported runners or set `CHROME=/usr/bin/chromium` for installed Chromium. Run `npm run test:e2e` and `BROWSER=webkit npm run test:e2e`. Screenshots go under test-results/browser. Run `npm run benchmark` with the local server running. Set URL to target another local port.
3. Follow SECURITY.md for the loopback Firestore emulator. Run `npm run test:rules` then `npm run test:sync-browser` with the emulator still running. The suite clears only the fixed demo project. Never target production for tests. The emulator download may need Node's `--use-env-proxy` in Cloud.
4. Inspect the PWA release checklist in [docs/PWA.md](docs/PWA.md). Report unmeasured device targets and failed checks explicitly.

## Data and release

Keep the six-hour Coasterpedia pipeline with retained Wikidata attribution. Captain Coaster has no verified redistribution agreement here. Do not scrape or substitute sources. See CATALOG_SETUP.md. Use the main-only manual preview first. Inspect counts, aliases, metadata coverage, attribution and removal warnings. Never hand-edit a generated snapshot, expose the provider key or publish a partial fetch.

Use a PR with read-only validation. Merge after approval. Pages deploys the allowlisted dist artifact from main. Keep privileged actions off pull requests. Firestore rules and existing backend indexes require separate review and publication. Do not overwrite unrelated indexes. Roll back by reverting the release via a PR, preserving subsequent catalog changes and all private data. Keep the existing origin to preserve authentication, guest storage and installed scope.
