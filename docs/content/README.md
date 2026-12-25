# Content

How to author the three content types this site publishes.

## Blog posts

Live in `src/content/blog/`. File naming: `YYYY-MM-DD-slug.md` (the regex pattern is in `src/content.config.ts`).

Required frontmatter:

```yaml
---
title: "Post Title in Sentence Case With Selective Capitals"
date: 2026-06-08
author: dataGriff
description: "Short one-line description — no trailing period"
tags: [tag-one, tag-two, hungovercoders]
image:
  path: /assets/2026-06-08-slug/link.png
---
```

Two optional fields:

```yaml
updated: 2026-12-07
series:
  name: Data Engineering with DuckDB
  part: 2
```

**`updated`** is the day a published post was last revised in a way a reader should know about. It shows as "Updated" beside the date, and it is the post's `dateModified` in the JSON-LD, its `article:modified_time` and its `<lastmod>` in the sitemap. A post without it uses `date` for all three. It comes from frontmatter and not from git history, so it is set by hand, and the build fails if it is earlier than `date`.

**`series`** joins posts that belong together. Every post with the same `name` gets a box under its title listing the parts in `part` order, with the current one marked, and a "Next in this series" link at the foot. Publishing a new part updates the earlier ones with no edit to them. The box appears once two parts are published, and the build fails if two posts in a series have the same `part`. The older and newer links stay in date order.

The `image.path` should point at a 1200×630 PNG share image. Generate it with:

```bash
node scripts/generate-share-image.mjs 2026-06-08-slug "Post Title" "by dataGriff"
```

The output lands at `public/assets/<slug>/link.png` — under `public/` so Astro copies it into `dist/client/`. Name the folder after the post's slug exactly, so the card `scripts/regenerate-all-share-images.mjs` writes is the one the post points at. Anything written to `dist/` outside `dist/client/` is not deployed (see [deployment/](../deployment/README.md)).

Pages with no `image` (home, listings, tags, about, projects, privacy, 404) share the site card at `public/og-image.png`, which `src/components/BaseHead.astro` falls back to. Regenerate it with a fourth argument naming the output:

```bash
node scripts/generate-share-image.mjs site "Folk tales of working in tech from the South Wales valleys" "Posts and projects by dataGriff" og-image.png
```

**Tags have one spelling.** `Azure` and `azure` share a tag page, so the build fails when a post spells a tag differently from the posts before it, and the message names both posts. Use the name's own spelling (`GitHub`, `DuckDB`, `.NET`). Tag pages are titled "Posts tagged Azure". The `hungovercoders` tag is not shown and gets no page.

**Openers vary.** `task blog:openers` (`scripts/check-openers.mjs`, and the `Blog · Openers Check` workflow on pull requests) fails when the newest post starts with the same two words as any of the three before it. The listings show the start of each post, so four in a row starting "I wanted" read as one template.

**Images and recordings.** Write images as plain markdown images, with the file under `public/assets/<slug>/` and the address starting `/assets/<slug>/`. The build reads each file's size and adds `width`, `height`, `loading="lazy"` (on all but the first image) and `decoding="async"`, so leave those off. A screen recording goes in as video, not as a GIF: a GIF of a few seconds is one to three megabytes and the same recording as video is a tenth of that. Follow the block below, with `width` and `height` set to the video's own size; the GIF inside is the fallback for a browser that cannot play video and is not downloaded otherwise.

```html
<video autoplay loop muted playsinline controls width="1284" height="720" aria-label="What the recording shows">
  <source src="/assets/<slug>/recording.mp4" type="video/mp4">
  <source src="/assets/<slug>/recording.webm" type="video/webm">
  <img src="/assets/<slug>/recording.gif" alt="What the recording shows">
</video>
```

To make the two files from a GIF:

```bash
ffmpeg -i recording.gif -movflags +faststart -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" -c:v libx264 -crf 26 -preset slow -an recording.mp4
ffmpeg -i recording.gif -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" -c:v libvpx-vp9 -crf 36 -b:v 0 -an recording.webm
```

## Training lessons

Live canonically in sibling `learn.*` repos under `content/`. Required frontmatter on each lesson markdown:

```yaml
---
title: "Lesson title"
series: "series-slug"
order: 3
description: "Short description"
canonical_url: "https://www.hungovercoders.com/training/series-slug/lesson-slug/"
---
```

`order` must match the leading number on the directory (e.g. `03-foo/` → `order: 3`) and must be unique within the series.

The site reads lessons from `training-repos/` at build time. See [architecture/](../architecture/README.md) for the wiring.

## Projects

Live in `src/content/projects/` as one markdown file per project:

```yaml
---
title: Project Name
description: "One-line description"
url: https://project.example.com
status: live
started: 2026-01-15
tags: [tag, tag]
order: 2
---
```

Body is optional — the projects page renders the frontmatter as a card.

## Voice and conventions

- British English.
- No trailing period on `description`.
- Tab indentation for YAML / Astro files.
- Per-component scoped CSS in `<style>` blocks; breakpoint is 720px.

## Privacy

Nothing published carries personal or account details. This covers post text, code blocks, alt text, screenshots, GIFs, video and share images.

- **Never publish:** email addresses, AWS account IDs and anything that contains one (ARNs, ECR URLs, bucket names), access keys and tokens, IP addresses, phone numbers, or home paths that show a username.
- **Use stand-ins:** `me@example.com` for an email, `123456789012` for an AWS account ID, `my-profile` for a named profile.
- **Check every image before it goes under `public/`.** Terminal prompts, browser address bars and cloud consoles are the usual leaks. Crop or mask the image, or retake it with the detail hidden.
- **Search the post and its code before publishing:** `grep -rnE '[0-9]{12}|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}|AKIA[0-9A-Z]{16}' <files>`, then read each hit.

The `dataGriff` handle and the `hungovercoders` organisation are public and fine to use.
