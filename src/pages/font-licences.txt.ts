// The licences of the three fonts this site serves, at /font-licences.txt.
//
// The fonts are under the SIL Open Font Licence, which asks that the copyright
// notice and the licence travel with every copy. The font files carry their
// copyright notice but not the licence text, so it is served beside them. The
// text is read from the same npm packages the font files come from
// (astro.config.mjs), so it always matches the version in use.
import atkinson from '../../node_modules/@fontsource/atkinson-hyperlegible/LICENSE?raw';
import jetbrainsMono from '../../node_modules/@fontsource/jetbrains-mono/LICENSE?raw';
import lora from '../../node_modules/@fontsource/lora/LICENSE?raw';
import { SITE_TITLE } from '../consts';

const fonts = [
	{ name: 'Atkinson Hyperlegible', use: 'body text', licence: atkinson },
	{ name: 'Lora', use: 'headings', licence: lora },
	{ name: 'JetBrains Mono', use: 'code', licence: jetbrainsMono },
];

const rule = '='.repeat(72);

export function GET() {
	const body = [
		`Fonts served by ${SITE_TITLE}`,
		'',
		'This site serves three fonts, unmodified, from the Fontsource packages on npm.',
		'Each is licensed under the SIL Open Font License, Version 1.1. The copyright',
		'notice and licence of each follow.',
		'',
		...fonts.flatMap((font) => [rule, `${font.name} (${font.use})`, rule, '', font.licence.trim(), '']),
	].join('\n');

	return new Response(body, {
		headers: { 'Content-Type': 'text/plain; charset=utf-8' },
	});
}
