// @ts-check

import cloudflare from '@astrojs/cloudflare';
import { unified } from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';
import rehypeExternalLinks from 'rehype-external-links';

import { hasTrainingLessons } from './scripts/has-training-lessons.mjs';
import { postDates } from './scripts/post-dates.mjs';
import { rehypeImageLinks } from './scripts/rehype-image-links.mjs';
import { rehypeImageSizes } from './scripts/rehype-image-sizes.mjs';
import { rehypeTableWrap } from './scripts/rehype-table-wrap.mjs';
import { remarkReadingTime } from './scripts/remark-reading-time.mjs';

// While there are no lessons, /training/ is a holding page that nothing links
// to (src/utils/training.ts), so it stays out of the sitemap as well.
const showTraining = hasTrainingLessons();

// Each post's `updated` date, or its `date`, becomes its <lastmod> in the sitemap.
const lastModified = postDates();

// The upright Latin files of a Fontsource package, one per weight.
const fontsource = (family, weights) =>
	weights.map((weight) => ({
		src: [`./node_modules/@fontsource/${family}/files/${family}-latin-${weight}-normal.woff2`],
		weight,
		style: 'normal',
		display: 'swap',
	}));

// https://astro.build/config
export default defineConfig({
	site: 'https://hungovercoders.com',
	integrations: [
		mdx(),
		sitemap({
			filter: (page) => showTraining || new URL(page).pathname !== '/training/',
			serialize(item) {
				const modified = lastModified(new URL(item.url).pathname);
				if (modified) item.lastmod = modified.toISOString();
				return item;
			},
		}),
	],

	markdown: {
		// The remark and rehype plugins are handed to the processor itself. The
		// `markdown.remarkPlugins` and `markdown.rehypePlugins` keys they used to
		// sit under are deprecated and will be removed in a later Astro major.
		processor: unified({
			remarkPlugins: [remarkReadingTime],
			rehypePlugins: [
				[rehypeExternalLinks, { target: '_blank', rel: ['noopener', 'noreferrer'] }],
				rehypeImageSizes,
				rehypeImageLinks,
				rehypeTableWrap,
			],
		}),
		shikiConfig: {
			themes: { light: 'github-light', dark: 'github-dark' },
		},
	},

	// All three fonts come from Fontsource npm packages, pinned by the lockfile,
	// so a build makes no font requests: a Google Fonts outage cannot deploy the
	// site in fallback fonts. Each package carries its Open Font Licence text.
	fonts: [
		{
			provider: fontProviders.local(),
			name: 'Atkinson',
			cssVariable: '--font-body',
			fallbacks: ['system-ui', 'sans-serif'],
			options: { variants: fontsource('atkinson-hyperlegible', [400, 700]) },
		},
		{
			provider: fontProviders.local(),
			name: 'Lora',
			cssVariable: '--font-display',
			fallbacks: ['Georgia', 'Cambria', 'serif'],
			options: { variants: fontsource('lora', [600, 700]) },
		},
		{
			provider: fontProviders.local(),
			name: 'JetBrains Mono',
			cssVariable: '--font-mono',
			fallbacks: ['Menlo', 'Consolas', 'monospace'],
			options: { variants: fontsource('jetbrains-mono', [400, 700]) },
		},
	],

	adapter: cloudflare({ prerenderEnvironment: 'node' }),
});
