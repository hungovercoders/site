# Security

How this site handles security headers, Content-Security-Policy, and DAST findings.

## Security headers

All headers are set via Cloudflare's `_headers` file convention at [`public/_headers`](../../public/_headers). The `@astrojs/cloudflare` adapter copies the file to `dist/client/` and the Cloudflare Worker applies the rules per response.

Site-wide defaults under `/*`:

- `Content-Security-Policy` — `default-src 'self'`. The only third-party origins site-wide are Cloudflare Web Analytics (`static.cloudflareinsights.com` in `script-src`, `cloudflareinsights.com` in `connect-src`) — a cookieless beacon, no other tracking. `/blog/*` has its own copy of the policy that also allows `https://giscus.app` in `script-src` and `frame-src`, for the comment box a reader opens with "Show comments". `'unsafe-inline'` is kept for `script-src` (Astro emits the theme/TOC/code-copy scripts inline) and `style-src` (Astro injects scoped `<style>` blocks inline). `'wasm-unsafe-eval'` is in `script-src` because the Pagefind search index loads through WebAssembly; without it the header search never returns a result. All of these relaxations are documented in [`CSP_EXCEPTIONS.md`](./CSP_EXCEPTIONS.md).
- `Strict-Transport-Security: max-age=15552000` — present because the `security:https` check requires HSTS
- `X-Frame-Options: DENY` + CSP `frame-ancestors 'none'`
- `X-Content-Type-Options: nosniff`
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Resource-Policy: same-origin`. This covers the share images too (`/og-image.png` and `/assets/<slug>/link.png`); there is no override. Link previews are fetched by the platform's servers, which the header does not restrict. It only stops another site embedding the image in a browser
- `Permissions-Policy` — denies geolocation, camera, microphone, and opts out of FLoC/Topics via `interest-cohort=()`
- `Referrer-Policy: strict-origin-when-cross-origin`

The bundled `slopstopper serve` parses `_headers` and applies matching rules per request, so CI tests asserting headers behave identically to the deployed Worker.

## DAST findings policy

The DAST workflow at `.github/workflows/ss-security-dast-check.yml` runs OWASP ZAP via Docker against the locally-served build on every PR. The gate at `task ss:security:dast` blocks the build on any medium-or-high finding *except* CSP findings on paths documented in [`CSP_EXCEPTIONS.md`](./CSP_EXCEPTIONS.md).

Four classes of finding are accepted by design and silenced via the consumer-side ZAP rule allowlist at [`.zap/rules.tsv`](../../.zap/rules.tsv):

- **Sub Resource Integrity Attribute Missing (rule 90003)** — ZAP flags cross-domain scripts for missing `integrity=`. The site's own cross-domain scripts are the Cloudflare Web Analytics beacon on every page and the Giscus loader on a blog post once a reader opens comments. Neither is versioned by its provider, so a hash pinned today would break the script at their next release. No blog post embeds a script from another site; where a post shows one, it is text inside a code block.
- **Source Code Disclosure - SQL (rule 10099)** — false positive on tutorial blog posts that contain SQL code blocks (e.g. Databricks exam prep, Cosmos emulator). ZAP's heuristic matches the SQL syntax and flags the page as if the application were leaking source code.

- **CSP: script-src / style-src unsafe-inline (rule 10055)** — the baseline relaxations explained in [`CSP_EXCEPTIONS.md`](./CSP_EXCEPTIONS.md).
- **Storable but Non-Cacheable Content (rule 10049)** — HTML is deliberately sent with `max-age=0, must-revalidate` so a deploy is never hidden behind a cached page.

Every rule entry in `.zap/rules.tsv` carries a `# why` comment so the exception is documented at the point of suppression.

## When you'd extend this

- **New CSP relaxation needed for a page** (as `/blog/*` has for the comment box): add a per-path `_headers` block, then document the relaxation in [`CSP_EXCEPTIONS.md`](./CSP_EXCEPTIONS.md). The DAST gate consults that file and swallows CSP findings on documented paths only.
- **New ZAP false-positive** to silence: add a rule entry to `.zap/rules.tsv` with a `# why` comment. Keep the list short and justified.
- **New deployed surface** (separate worker, redirect target, etc.): add the headers via that worker's own config; don't try to push them through `public/_headers` since that only covers the Astro-built assets.
