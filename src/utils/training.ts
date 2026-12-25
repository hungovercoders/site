import { getCollection } from 'astro:content';

// Training is linked from the header, footer, 404 page and llms.txt only while
// there are lessons to show. The lessons come from the sibling learn.* repos
// (scripts/fetch-training-repos.sh); when none is listed there the section is
// a holding page, and a prime navigation slot should not lead to one. Nothing
// here needs to change when the lessons return.
export async function hasTraining(): Promise<boolean> {
	return (await getCollection('training')).length > 0;
}
