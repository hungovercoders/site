# Operations

Quality gates, runbooks, and notes on the pipeline that watches this site.

## Quality pipeline

The site uses [slopstopper](https://slopstopper.dev) as its CI quality suite. Every PR and push to `main` runs the badges shown on the [README](../../README.md) — security (SAST, secrets, dependency CVEs), hygiene (complexity, docs, auto-label), reliability (smoke, accessibility, Core Web Vitals, SEO, Playwright), operational (failure tracker, doc auto-updater).

All checks are defined as `task ss:*` targets in `Taskfile.ss.yml` and runnable locally:

```bash
task --list                              # see every available check
task ss:security:secrets                 # gitleaks scan
task ss:hygiene:complexity               # cyclomatic complexity
task ss:hygiene:docs-structure           # every doc under docs/ is routed
task ss:reliability:accessibility -- https://www.hungovercoders.com
```

Before you add or move a doc, read [`docs/README.md`](../README.md) for the routing table the `docs-structure` check validates — every doc needs a trigger-first route there or in its category README, and `AGENTS.md`, `README.md` and the map each have a token budget enforced by `entry-files`.

### Site feature checks

The slopstopper checks prove that pages load. `tests/site-features.spec.ts` proves that the features on them work under the headers the site ships, because search and comments each reached production broken while everything else was green. It runs in `.github/workflows/site-features-check.yml` on every PR and push to `main`, and locally:

```bash
npm run build
task site:features
```

It serves the build with `slopstopper serve`, which applies `public/_headers`, then in a browser: searches for a word from the newest post's title and expects a blog result, opens the newest post and presses "Show comments", checks that a page outside `/blog/` still refuses the comment loader, counts the search boxes on the not-found page, follows the series links on a post that is part of a series, loads every font the page declares and expects each to come from the site, checks that no page scrolls sideways on a 320px or 360px screen, and loads the main pages. Any Content Security Policy refusal the browser reports fails the test. `giscus.app` is replaced by a stand-in, so the check does not depend on that service being up; the browser still applies the policy to the request.

When you add a feature that loads a script, frame, font or data from anywhere new, add a test that uses it. When you change `public/_headers`, this is the check that tells you what broke.

## Common runbooks

### "Site is down" alert

1. Check Cloudflare dashboard → Workers → `site` → Logs for runtime errors.
2. Check the most recent push to `main` and the corresponding Workers Builds deploy.
3. If the deploy failed, revert the bad commit or re-deploy from a known-good commit via `npm run deploy` locally.
4. DNS is at Namecheap, not Cloudflare — if the symptom is "DNS doesn't resolve", check there first.

### "Build works locally but assets 404 in prod"

Almost always the `dist/client/` gotcha — see [deployment/](../deployment/README.md). Check the wrangler deploy log for `Read N files from .../dist/client` and confirm the missing asset is under that root, not in `dist/` or `dist/server/`.

### "Site · Features Check is failing"

Read the failing test's message: it names the feature and quotes anything the Content Security Policy refused. A refusal means `public/_headers` no longer allows something the page loads (see [security/](../security/README.md) before widening the policy). No refusal means the feature itself broke: reproduce with `npm run build && task site:features`, and open the report under `tests/playwright-report/` from the run's artefacts.

### "Slopstopper workflow is failing"

Each failed run posts a PR comment / opens an issue with the report. Look there first. Most reliability checks have both a local-build path (PR/push) and a deployed-URL path (schedule); the local-build path needs `server.js` running on port 8080.

### "Share image is missing on social preview"

1. Confirm the post's frontmatter has an `image.path` pointing under `/assets/<slug>/link.png`.
2. Confirm the file exists at `public/assets/<slug>/link.png` (or regenerate it via `scripts/generate-share-image.mjs`).
3. After deploy, verify with [metatags.io](https://metatags.io/) — it shows what Twitter/Facebook actually pick up.

## Useful references

- Cloudflare dashboard: workers → `site` → Deployments / Logs / Custom domains
- Wrangler CLI: `npx wrangler` from the repo root (configured by `wrangler.jsonc`)
- Cloudflare Workers Builds: dashboard build/deploy history per push
