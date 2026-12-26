# Architecture

How the site is put together.

## Stack

- **[Astro](https://astro.build)** with `@astrojs/cloudflare` adapter — pages, layouts, content collections, build pipeline.
- **Cloudflare Workers** — runs the built site. The Worker is named `site` and is custom-bound to `hungovercoders.com` + `www.hungovercoders.com`.
- **[Pagefind](https://pagefind.app)** — static search index, generated at build time into `dist/client/pagefind/`.
- **Cloudflare Web Analytics** — a cookieless, privacy-first beacon (no cookies, no cross-site tracking, no tag manager). Wired in `src/components/BaseHead.astro`, gated on `CF_BEACON_TOKEN` in `src/consts.ts` (see [`docs/deployment/README.md`](../deployment/README.md) and [`docs/security/README.md`](../security/README.md)).

## Repo layout

```
src/
  components/        Page chrome: BaseHead, Header, HeaderLink, Footer, SocialLinks, Search
                     Listings: PageHeader, PostCard, FormattedDate
                     Posts: Giscus, TocHighlight, CodeCopyButtons, ImageZoom
  content/blog/      Blog posts (YYYY-MM-DD-slug.md)
  content/projects/  Live project entries
  content.config.ts  Astro content-collection schemas
  layouts/           BlogPost.astro, TrainingLesson.astro
  pages/             Routes (see Routing below)
  styles/global.css
  utils/             posts.ts (reading time, tag slugs, visible tags), excerpt.ts, training.ts (are there lessons?), series.ts (the parts of a post's series)
  consts.ts          SITE_TITLE, SITE_DESCRIPTION, GISCUS_*, CF_BEACON_TOKEN
public/              Static assets (favicons, share images per post)
scripts/             Build: fetch-training-repos.sh, link-local-repos.sh
                     Markdown plugins: remark-reading-time, rehype-image-sizes, rehype-image-links, rehype-table-wrap
                     Share images: generate-share-image.mjs, regenerate-all-share-images.mjs
                     Config helpers: has-training-lessons.mjs, post-dates.mjs. Gate: check-openers.mjs. One-off migrations: migrate-jekyll-posts.py, strip-manual-tocs.mjs
tests/               site-features.spec.ts: search, comments, series links and fonts used in a browser under the real headers
training-repos/      Gitignored — populated at build by fetch-training-repos.sh
redirects/           Separate worker that 301s the old blog.hungovercoders.com addresses to the apex
.ss/                 Slopstopper install markers. The checks themselves come from the pinned slopstopper-cli;
                     reports are written to .ss/reports/ (gitignored)
.github/workflows/   ss-*.yml (slopstopper) + repo-specific
```

## Training-content wiring

Lesson markdown lives canonically in sibling `learn.*` repos. The Astro glob loader reads from `training-repos/` at build time. The directory is gitignored and populated two ways:

- **CI / Cloudflare Workers Builds:** `npm run build` runs `scripts/fetch-training-repos.sh` first, which shallow-clones each repo listed in the script.
- **Local dev:** run `./scripts/link-local-repos.sh` once after cloning. It auto-discovers `learn.*` sibling directories and symlinks them into `training-repos/`.

**While there are no lessons, Training is hidden.** The header, footer, 404 page and `/llms.txt` link to Training only when the `training` collection has entries (`src/utils/training.ts`), the home page shows its Training section on the same test, and `astro.config.mjs` leaves `/training/` out of the sitemap (`scripts/has-training-lessons.mjs`, which looks at the files because the config is read before collections exist). The page itself is still built. Putting a repo back in `REPOS` brings every link back with no other change.

To add a new training series: create `learn.<topic>` following the `content/` + `examples/` layout, then add `"learn.<topic>"` to the `REPOS` array in `scripts/fetch-training-repos.sh`. `link-local-repos.sh` picks it up automatically.

## Listing pages

`src/components/PageHeader.astro` (eyebrow, title, lead, optional action link) opens every listing page, and `src/components/PostCard.astro` renders a blog post wherever posts are listed: as a tile on the home page and as a date-led row on `/blog` and `/tags/<slug>/`. Listings are deliberately text-first; the share images under `public/assets/<slug>/link.png` already carry the post title, so they are kept for social cards only. The helpers the listings share (reading time, tag slugs, the hidden site-wide tag) live in `src/utils/posts.ts`. The reading time on a listing is read from the rendered post (`remarkPluginFrontmatter.minutesRead`, set by `scripts/remark-reading-time.mjs`), so it is always the figure the post's own page shows. Blog post pages get older/newer navigation from `src/pages/blog/[...slug].astro`, which passes neighbours into `BlogPost.astro`. The "On this page" list in `BlogPost.astro` and `TrainingLesson.astro` is kept in step with the section being read by `src/components/TocHighlight.astro`, which works from scroll position so that a click on an entry or a jump still moves the highlight.

## Post images and the feed

`scripts/rehype-image-sizes.mjs` runs on every markdown image at build time: it reads the file under `public/` and sets `width` and `height`, makes every image after a post's first lazy, and makes the fallback image inside a `<video>` lazy so that it is never downloaded by a browser that plays the video. `scripts/rehype-image-links.mjs` then wraps each image in a link for `src/components/ImageZoom.astro`. `src/pages/rss.xml.js` builds `/rss.xml` newest first, with each post's visible tags as categories and its author as `dc:creator`.

## Fonts

The site serves three fonts: Atkinson Hyperlegible for body text, Lora for headings and JetBrains Mono for code. All three come from Fontsource npm packages (`@fontsource/atkinson-hyperlegible`, `@fontsource/lora`, `@fontsource/jetbrains-mono`), pinned by the lockfile, and `astro.config.mjs` points Astro's local font provider at the upright Latin WOFF2 file for each weight. A build makes no font requests, so it cannot quietly fall back when a font service is down, and a missing font file fails the build. To add a weight, add it to the list in `astro.config.mjs`.

The fonts are under the SIL Open Font Licence 1.1 and are served unmodified. The files carry their copyright notice but not the licence text, so `src/pages/font-licences.txt.ts` serves the three licences at `/font-licences.txt`, read from the same packages, and the footer links to it.

## Post dates and series

A post's optional `updated` and `series` frontmatter (see [content/](../content/README.md)) is used in three places. `src/layouts/BlogPost.astro` shows the updated date and the series box. `src/components/BaseHead.astro` writes `dateModified` and the two `article:*` time tags. `astro.config.mjs` gives each post a `<lastmod>` in the sitemap from `scripts/post-dates.mjs`, which reads the dates straight from the files because the config is read before collections exist. `src/utils/series.ts` works out the parts of a series for `src/pages/blog/[...slug].astro`.

## Home page

`src/pages/index.astro` is assembled from the content collections at build time: the latest post is featured in a dark panel, the next three follow as tiles, topics are the most-used blog tags (merged case-insensitively, matching the lower-cased `/tags/<slug>/` routes), and projects are the `live` entries. Training series only render when the collection has content.

## Search

Pagefind indexes `dist/client/**/*.html` at the end of every build, writing to `dist/client/pagefind/`. The site loads the generated pagefind UI assets from `BaseHead.astro` and wires up the Default UI in `src/components/Search.astro`.

Only content marked `data-pagefind-body` is indexed: the `<article>` in `BlogPost.astro` and `TrainingLesson.astro`, and the `<main>` of `/about` and `/projects`. Listing pages (home, `/blog`, `/tags`) are left out on purpose, since they repeat post titles and would crowd the posts out of the results. Chrome inside an indexed region that is not content (contents list, older and newer links, comments) carries `data-pagefind-ignore`. A new page type has to opt in with `data-pagefind-body` to be searchable.

`Search.astro` takes an `id` prop (default `search`) and each instance mounts on its own element, so a page can carry more than one box: the header has one everywhere and the 404 page adds a second in its body. Pagefind reads its index through WebAssembly, which is why `script-src` in `public/_headers` carries `'wasm-unsafe-eval'` (see [`docs/security/CSP_EXCEPTIONS.md`](../security/CSP_EXCEPTIONS.md)).

## Comments

`src/components/Giscus.astro` sits at the foot of every blog post (rendered by `BlogPost.astro`) and is switched on by the four `GISCUS_*` values in `src/consts.ts`. It shows a "Show comments" button and loads nothing from `giscus.app` until the reader presses it, or comes back to the post from the GitHub sign-in they started there. The box takes the site's own light or dark setting, and the theme toggle in `Header.astro` keeps it in step afterwards. The `/blog/*` rule in `public/_headers` is what lets the loader and its iframe through the CSP (see [security/CSP_EXCEPTIONS.md](../security/CSP_EXCEPTIONS.md)), and `src/pages/privacy.astro` describes what a reader's browser sends once they open comments. Change the three together.

## Routing

- `/` — home (`src/pages/index.astro`)
- `/blog` and `/blog/<slug>/` — blog list + posts
- `/about` — author / site
- `/projects` — one page listing the entries in `src/content/projects/`; a project has no page of its own
- `/training/<series>/` and `/training/<series>/<lesson>/` — lessons sourced from sibling `learn.*` repos
- `/tags/` and `/tags/<tag>/` — every tag, and the posts under one
- `/privacy` — privacy statement
- `/rss.xml`, `/llms.txt`, `/sitemap-index.xml`, `/font-licences.txt` — feed, agent index, sitemap and the licences of the fonts served
- any other address — `src/pages/404.astro`

The apex `hungovercoders.com` is the canonical host and the `site` worker serves it directly. `www.hungovercoders.com` is bound to the same worker and serves the same pages; it does not redirect yet (see [deployment/](../deployment/README.md)). The separate worker in `redirects/` handles only `blog.hungovercoders.com`, sending each old address to its new one on the apex with a 301.
