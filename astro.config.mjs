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

	fonts: [
		{
			provider: fontProviders.local(),
			name: 'Atkinson',
			cssVariable: '--font-body',
			fallbacks: ['system-ui', 'sans-serif'],
			options: {
				variants: [
					{
						src: ['./src/assets/fonts/atkinson-regular.woff'],
						weight: 400,
						style: 'normal',
						display: 'swap',
					},
					{
						src: ['./src/assets/fonts/atkinson-bold.woff'],
						weight: 700,
						style: 'normal',
						display: 'swap',
					},
				],
			},
		},
		{
			provider: fontProviders.google(),
			name: 'Lora',
			cssVariable: '--font-display',
			fallbacks: ['Georgia', 'Cambria', 'serif'],
			weights: [600, 700],
			styles: ['normal'],
		},
		{
			provider: fontProviders.google(),
			name: 'JetBrains Mono',
			cssVariable: '--font-mono',
			fallbacks: ['Menlo', 'Consolas', 'monospace'],
			weights: [400, 700],
			styles: ['normal'],
		},
	],

	adapter: cloudflare({ prerenderEnvironment: 'node' }),
});
