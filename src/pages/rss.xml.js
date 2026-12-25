import { getCollection } from 'astro:content';
import rss from '@astrojs/rss';
import { SITE_DESCRIPTION, SITE_TITLE } from '../consts';
import { visibleTags } from '../utils/posts';

// Text that goes into hand-written XML has to be escaped by hand.
const xml = (text) =>
	String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function GET(context) {
	// Newest first: anything that takes the head of the feed should get the latest post.
	const posts = (await getCollection('blog')).sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
	const self = new URL('rss.xml', context.site).href;

	return rss({
		title: SITE_TITLE,
		description: SITE_DESCRIPTION,
		site: context.site,
		xmlns: {
			atom: 'http://www.w3.org/2005/Atom',
			dc: 'http://purl.org/dc/elements/1.1/',
		},
		customData: `<language>en-gb</language><atom:link href="${xml(self)}" rel="self" type="application/rss+xml"/>`,
		// Each field is set by name. Spreading the frontmatter in put the author's
		// handle in <author>, where RSS 2.0 requires an email address.
		items: posts.map((post) => ({
			title: post.data.title,
			description: post.data.description,
			pubDate: post.data.date,
			link: `/blog/${post.id}/`,
			categories: visibleTags(post.data.tags),
			customData: `<dc:creator>${xml(post.data.author)}</dc:creator>`,
		})),
	});
}
