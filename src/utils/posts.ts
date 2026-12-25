// Helpers shared by the listing pages (home, blog, tags).
import { render, type CollectionEntry } from 'astro:content';

// The figure a listing shows is the one the post's own page shows: both read
// what scripts/remark-reading-time.mjs worked out from the parsed post.
// Counting the raw markdown here instead counted link targets and image paths
// as words, so a listing could say 12 minutes and the post 10.
export async function minutesToRead(post: CollectionEntry<'blog'>): Promise<number> {
	const { remarkPluginFrontmatter } = await render(post);
	return remarkPluginFrontmatter.minutesRead;
}

export const tagSlug = (tag: string) => tag.toLowerCase().replace(/\s+/g, '-');

// The "hungovercoders" tag names the site, not a topic, so it is not shown
// as a chip and gets no tag page.
export const visibleTags = (tags?: string[]) =>
	(tags ?? []).filter((t) => t.toLowerCase() !== 'hungovercoders');
