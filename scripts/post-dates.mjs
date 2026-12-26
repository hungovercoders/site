// The date each blog post was last changed, for <lastmod> in the sitemap:
// the post's `updated` frontmatter, or its `date` when it has not been revised.
//
// astro.config.mjs uses this because the config is read before the content
// collections exist. It reads two plain `key: value` lines from each file's
// frontmatter, which is all it needs and keeps a YAML parser out of the config.
// The dates come from frontmatter and not from git: build environments often
// clone shallow, so commit dates are not dependable at build time.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const POST = /^\d{4}-\d{2}-\d{2}-.+\.md$/;

function field(frontmatter, name) {
	const match = frontmatter.match(new RegExp(`^${name}:[ \\t]*(.+?)[ \\t]*$`, 'm'));
	if (!match) return undefined;
	const date = new Date(match[1].replace(/^["']|["']$/g, ''));
	return Number.isNaN(date.getTime()) ? undefined : date;
}

// Astro builds a post's address from its file name and drops punctuation on
// the way (`…-with-trunk.io.md` is served at `…-with-trunkio/`). Both sides are
// reduced the same way here, so a file and its page meet whatever was dropped.
const key = (slug) => slug.toLowerCase().replace(/[^a-z0-9_-]/g, '');

// Returns a lookup from a page's path ('/blog/<slug>/') to a Date, or to
// undefined for a page that is not a post.
export function postDates(dir = 'src/content/blog') {
	const root = path.resolve(process.cwd(), dir);
	const dates = new Map();
	const lookup = (pathname) => {
		const slug = pathname.match(/^\/blog\/([^/]+)\/?$/)?.[1];
		return slug ? dates.get(key(slug)) : undefined;
	};
	let files = [];
	try {
		files = readdirSync(root).filter((name) => POST.test(name));
	} catch {
		return lookup;
	}
	for (const name of files) {
		const text = readFileSync(path.join(root, name), 'utf8');
		const frontmatter = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1];
		if (!frontmatter) continue;
		const date = field(frontmatter, 'updated') ?? field(frontmatter, 'date');
		if (date) dates.set(key(name.replace(/\.md$/, '')), date);
	}
	return lookup;
}
