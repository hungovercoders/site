# CSP exceptions

This file is the **single source of truth** for every per-path Content-Security-Policy relaxation on the hungovercoders site. The slopstopper DAST gate (`task ss:security:dast`) reads this file and swallows CSP findings whose URL path appears under `## Exceptions` below. Non-CSP findings and undocumented paths still block.

## Why this exists

The site ships a tight CSP (`default-src 'self'`). The only third-party origin it loads on every page is Cloudflare Web Analytics (a cookieless beacon). Blog posts can also load the Giscus comment box, and only when a reader asks for it (see `/blog/*` under Exceptions). Everything else is first-party. The other relaxations are structural to how Astro emits inline scripts and styles. Where we can't avoid a CSP relaxation — because the framework forces inline scripts/styles, or we load a specific third-party origin — we document it here so the DAST gate can stop blocking on it.

## Baseline relaxations (site-wide CSP)

The site-wide CSP shipped from `public/_headers` includes the relaxations below. Some are flagged by ZAP as Medium-severity findings under plugin 10055. These are baseline policy decisions, not per-path overrides, so they are documented here for reviewers but live outside the per-path `## Exceptions` table that the drift check parses.

- **`script-src 'unsafe-inline'`** — Astro emits small client scripts (the theme/dark-mode toggle, table-of-contents, code-copy) inline rather than as external files. The only inline scripts are the site's own. Astro's built-in `security.csp` option (stable since Astro 6) can replace `'unsafe-inline'` with hashes, but it is not used here: by Astro's own account it does not support Shiki, which highlights every code block on this site, and it emits no hashes for a directive that still carries `'unsafe-inline'`. Adopting it means changing the highlighter and hand-keeping hashes for the `is:inline` scripts, so it is a piece of work in its own right, not a setting to switch on.
- **`script-src 'wasm-unsafe-eval'`** — Pagefind, the site search, compiles its index reader from WebAssembly (`/pagefind/pagefind.js` loads a first-party `.wasm` file). Browsers refuse to compile WebAssembly under a `script-src` that lacks this source, and the search box then sits on "Searching…" for good. It permits WebAssembly compilation only; `eval()` and `new Function()` stay blocked. It is site-wide because the search box is in the header of every page.
- **`style-src 'unsafe-inline'`** — Astro's component-scoped `<style>` blocks are inlined into each HTML page at build time. Without `'unsafe-inline'` every page's own styling would fail to load. This is structural to how Astro renders scoped CSS.
- **`script-src https://static.cloudflareinsights.com`** — loads the Cloudflare Web Analytics beacon `https://static.cloudflareinsights.com/beacon.min.js` (cookieless, privacy-first). Wired via `src/components/BaseHead.astro` and gated on `CF_BEACON_TOKEN` in `src/consts.ts`; it ships only when that token is set.
- **`connect-src https://cloudflareinsights.com`** — the beacon POSTs aggregate metrics to `cloudflareinsights.com/cdn-cgi/rum`. No other connect origins are allowed.

**Why these are tolerable:**

- The site is a static blog with no user-supplied input rendered into HTML. XSS via untrusted content isn't a vector here — every page is built from markdown the maintainer wrote, then served statically.
- `default-src 'self'` and explicit per-directive allowances mean nothing loads from origins we haven't named. The named third parties are Cloudflare's analytics edge on every page and `giscus.app` on `/blog/*`. No other CDN or hosted dependency can get script into our pages.
- `frame-ancestors 'none'` and `X-Frame-Options: DENY` block clickjacking regardless.

**Approved by:** PR introducing the security headers — see `git log public/_headers`.

**Refresh policy:** the only third-party origins are Cloudflare Web Analytics (`static.cloudflareinsights.com`, `cloudflareinsights.com`) site-wide and Giscus (`giscus.app`) on `/blog/*`. If another is ever added, prefer naming that specific origin in the relevant directive over loosening `'unsafe-inline'`, and document it here.

**Fallback:** none needed — the CSP doesn't block anything that affects the user's experience; it's the relaxations themselves that ZAP flags.

## Exceptions

Each `### /<path>` heading below matches a per-path `Content-Security-Policy` rule in `public/_headers`. The drift check enforces parity between the two.

### /blog/*

- **Origin allowed:** `https://giscus.app` is the addition. The rule repeats the whole policy, so it also carries the two site-wide origins, `https://static.cloudflareinsights.com` and `https://cloudflareinsights.com`.
- **Directives added:** `script-src https://giscus.app` and `frame-src https://giscus.app`. Unchanged from the site-wide policy: `script-src https://static.cloudflareinsights.com` and `connect-src https://cloudflareinsights.com`.
- **Loader SRI:** n/a. The loader `https://giscus.app/client.js` is not versioned, so a hash would break the comment box whenever Giscus ships a change.
- **Why:** blog posts offer comments through Giscus, which stores them as GitHub Discussions in this repository. Its loader runs on the post and opens an iframe from the same origin that holds the comment box.
- **Approved by:** the site owner, in the pull request that fixed #144.
- **Data leaving site:** nothing until a reader presses "Show comments". After that the reader's browser sends its IP address, user agent and the post's address to `giscus.app`, and to GitHub for avatars inside the iframe. A reader who signs in to comment authorises the Giscus GitHub app, and Giscus keeps an encrypted sign-in token in the browser's local storage.
- **Refresh policy:** n/a, there is no hash to refresh. When the site-wide policy changes, change the `/blog/*` copy in `public/_headers` to match.

How it is contained:

- Nothing from `giscus.app` is requested until a reader presses "Show comments" (`src/components/Giscus.astro`), or returns to the post from the GitHub sign-in they started there. Reading a post loads no Giscus code.
- The comments render inside the iframe, so what commenters write cannot reach the page.
- The rule covers `/blog/*` only. Every other path keeps the site-wide policy.

What is accepted: the loader runs in the site's own origin and cannot be pinned, so this is a standing trust in `giscus.app` for readers who open comments.

How the rule is written: the `/blog/*` block in `public/_headers` detaches the site-wide header (`! Content-Security-Policy`) and then sets the full policy again with the two additions. A second header on its own would be enforced alongside the first and could only tighten it.

Fallback: if the loader is blocked or fails, the post shows a line pointing to the discussion on GitHub. The post itself is unaffected.
