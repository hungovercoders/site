import { getCollection } from 'astro:content';

// Training is linked from the header, footer, 404 page and llms.txt only while
// there are lessons to show. The lessons come from the sibling learn.* repos
// (scripts/fetch-training-repos.sh); when none is listed there the section is
// a holding page, and a prime navigation slot should not lead to one. Nothing
// here needs to change when the lessons return.
//
// The header and footer ask on every page. A build keeps the first answer, so
// the collection is read once and Astro's "collection is empty" warning is
// logged once and not for each of 130 pages. The dev server asks every time,
// so a lesson added while it runs shows up.
let answer: Promise<boolean> | undefined;

export function hasTraining(): Promise<boolean> {
	const ask = () => getCollection('training').then((lessons) => lessons.length > 0);
	if (!import.meta.env.PROD) return ask();
	answer ??= ask();
	return answer;
}
