// True when training-repos/ holds at least one lesson, by the same pattern the
// training content collection loads (**/docs/*/README.md in src/content.config.ts).
//
// astro.config.mjs uses this to keep /training/ out of the sitemap while the
// section is empty. Pages can ask the collection itself (src/utils/training.ts);
// the config is read before collections exist, so it looks at the files.
import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const SKIP = new Set(['node_modules', '.git']);

function entries(dir) {
	try {
		return readdirSync(dir).filter((name) => !SKIP.has(name));
	} catch {
		return [];
	}
}

// statSync follows symlinks, which is how local development links the repos in.
function isDirectory(target) {
	try {
		return statSync(target).isDirectory();
	} catch {
		return false;
	}
}

function isFile(target) {
	try {
		return statSync(target).isFile();
	} catch {
		return false;
	}
}

function holdsLesson(dir, depth) {
	if (depth > 6) return false;
	for (const name of entries(dir)) {
		const child = path.join(dir, name);
		if (!isDirectory(child)) continue;
		if (name === 'docs' && entries(child).some((lesson) => isFile(path.join(child, lesson, 'README.md')))) {
			return true;
		}
		if (holdsLesson(child, depth + 1)) return true;
	}
	return false;
}

export function hasTrainingLessons(root = 'training-repos') {
	return holdsLesson(path.resolve(process.cwd(), root), 0);
}
