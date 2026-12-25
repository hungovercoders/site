// Give every markdown image what the browser needs to load it well:
//
// - `width` and `height`, read from the file under public/, so the page holds
//   the image's space before it arrives and the text below does not jump;
// - `loading="lazy"` on every image after the first, so a tutorial with thirty
//   screenshots does not fetch them all up front;
// - `decoding="async"`, so decoding a large image does not hold up the text.
//
// The first image is left eager because it is the likeliest to be on screen
// when the page opens. Sizes the author wrote by hand are left alone, as are
// images from other sites.
//
// An image inside <video> is the fallback for browsers that cannot play the
// video. Browsers that can play it still download an eager fallback, which put
// a 1.7 MB GIF behind a 280 KB video, so a fallback is always lazy: it is
// never laid out, so it is never fetched. A <video> written in a post is still
// a string of HTML at this point, so those are handled as text.
import path from 'node:path';
import sharp from 'sharp';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

// A post is rendered more than once per build (its own page and each listing
// that shows its reading time), so each file is measured once.
const measured = new Map();

function sizeOf(src) {
	if (!src.startsWith('/') || src.startsWith('//')) return null;
	const file = path.join(PUBLIC_DIR, decodeURIComponent(src.split(/[?#]/)[0]));
	if (!file.startsWith(PUBLIC_DIR + path.sep)) return null;
	if (!measured.has(file)) {
		measured.set(
			file,
			sharp(file)
				.metadata()
				.then(({ width, height }) => (width && height ? { width, height } : null))
				// A missing or unreadable file is the broken-image check's business, not the build's.
				.catch(() => null),
		);
	}
	return measured.get(file);
}

// `<img ...>` tags in a block of raw HTML that holds a <video>.
function lazyFallbacks(html) {
	if (!/<video\b/i.test(html)) return html;
	return html.replace(/<img\b(?![^>]*\bloading=)/gi, '<img loading="lazy" decoding="async"');
}

function collect(node, insideVideo, found) {
	for (const child of node.children ?? []) {
		if (child.type === 'raw') child.value = lazyFallbacks(child.value);
		if (child.type !== 'element') continue;
		if (child.tagName === 'img') found.push({ image: child, insideVideo });
		else collect(child, insideVideo || child.tagName === 'video', found);
	}
}

export function rehypeImageSizes() {
	return async function (tree) {
		const found = [];
		collect(tree, false, found);

		let seenFirst = false;
		for (const { image, insideVideo } of found) {
			const props = (image.properties ??= {});
			props.decoding ??= 'async';
			if (insideVideo || seenFirst) props.loading ??= 'lazy';
			if (!insideVideo) seenFirst = true;

			if (props.width || props.height || typeof props.src !== 'string') continue;
			const size = await sizeOf(props.src);
			if (size) {
				props.width = size.width;
				props.height = size.height;
			}
		}
	};
}
