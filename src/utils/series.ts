import type { CollectionEntry } from 'astro:content';

type Post = CollectionEntry<'blog'>;

export type SeriesPart = { part: number; title: string; href: string; current: boolean };
export type SeriesInfo = {
	name: string;
	// "Part 2 of 3", or "Part 4" when the published parts do not run 1..n.
	label: string;
	parts: SeriesPart[];
	next?: SeriesPart;
};

const key = (name: string) => name.trim().toLowerCase();

// The other parts of the series a post belongs to, in part order. Built from
// the `series` frontmatter of every post, so publishing a new part updates the
// earlier ones with no edit to them. A series with one published part gives
// nothing: there is nothing yet to link to.
export function seriesFor(post: Post, posts: Post[]): SeriesInfo | undefined {
	const { series } = post.data;
	if (!series) return undefined;

	const members = posts
		.filter((p) => p.data.series && key(p.data.series.name) === key(series.name))
		.sort((a, b) => a.data.series!.part - b.data.series!.part);

	members.forEach((member, i) => {
		const previous = members[i - 1];
		if (previous && previous.data.series!.part === member.data.series!.part) {
			throw new Error(
				`Series "${series.name}" has two posts numbered part ${member.data.series!.part}: ${previous.id} and ${member.id}`,
			);
		}
	});

	if (members.length < 2) return undefined;

	const parts = members.map((member) => ({
		part: member.data.series!.part,
		title: member.data.title,
		href: `/blog/${member.id}/`,
		current: member.id === post.id,
	}));
	const contiguous = parts.every((p, i) => p.part === i + 1);

	return {
		name: series.name,
		label: contiguous ? `Part ${series.part} of ${parts.length}` : `Part ${series.part}`,
		parts,
		next: parts.find((p) => p.part > series.part),
	};
}
