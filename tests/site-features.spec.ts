import { expect, test, type Page } from '@playwright/test';

/**
 * Feature checks for this site, run against the build served with the real
 * response headers (see playwright.config.js in this folder).
 *
 * Search and comments both reached production broken while every other check
 * was green, because the Content Security Policy refused them and nothing
 * used either feature. Each test here uses a feature the way a reader does
 * and fails on any Content Security Policy refusal the browser reports.
 */

/** Collects what the browser says the Content Security Policy refused. */
function watchCsp(page: Page): string[] {
	const refusals: string[] = [];
	page.on('console', (message) => {
		if (/Content Security Policy/i.test(message.text())) refusals.push(message.text());
	});
	return refusals;
}

function expectNoRefusals(refusals: string[], where: string) {
	expect(refusals, `${where}: the Content Security Policy refused something:\n${refusals.join('\n')}`).toHaveLength(0);
}

/** The address and title of the newest post, read from the blog listing. */
async function newestPost(page: Page): Promise<{ href: string; title: string }> {
	await page.goto('/blog/');
	const link = page.locator('main a[href^="/blog/"]:not([href="/blog/"])').first();
	const href = await link.getAttribute('href');
	expect(href, 'the blog listing should link to at least one post').toBeTruthy();
	await page.goto(href!);
	const title = (await page.locator('h1').first().innerText()).trim();
	return { href: href!, title };
}

/**
 * Stands in for giscus.app, so the check does not depend on a third party
 * being up. The browser still applies the page's policy to these requests:
 * a policy that does not allow giscus.app refuses them before they are made.
 */
async function stubGiscus(page: Page) {
	await page.route('https://giscus.app/**', (route) => {
		if (route.request().url().includes('/client.js')) {
			return route.fulfill({
				contentType: 'application/javascript',
				headers: { 'access-control-allow-origin': '*' },
				body: `(() => {
					const me = document.currentScript;
					const frame = document.createElement('iframe');
					frame.className = 'giscus-frame';
					frame.title = 'Comments';
					frame.src = 'https://giscus.app/en/widget?theme=' + me.dataset.theme;
					me.insertAdjacentElement('afterend', frame);
				})();`,
			});
		}
		return route.fulfill({ contentType: 'text/html', body: '<!doctype html><p id="stub">comment box</p>' });
	});
}

test.describe('Site features under the real headers', () => {
	test('header search finds a post', async ({ page }) => {
		const refusals = watchCsp(page);
		const { title } = await newestPost(page);
		// The longest plain word in the newest post's title is a term the index must hold.
		const term = (title.match(/[A-Za-z]{5,}/g) ?? []).sort((a, b) => b.length - a.length)[0];
		expect(term, `no searchable word in the newest post's title: "${title}"`).toBeTruthy();

		await page.goto('/');
		const input = page.locator('header .site-search input');
		await expect(input, 'the search box should appear in the header').toBeVisible();
		await input.fill(term!);

		const results = page.locator('header .site-search .pagefind-ui__result-link');
		// Soft, so a refusal by the policy is reported alongside the missing result.
		await expect.soft(results.first(), `searching for "${term}" should list a result`).toBeVisible();
		expectNoRefusals(refusals, 'search');
		const hrefs = await results.evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''));
		expect(
			hrefs.some((href) => href.includes('/blog/')),
			`searching for "${term}" should list a blog post, got: ${hrefs.join(', ')}`,
		).toBe(true);
	});

	test('a post loads cleanly and opens comments on request', async ({ page }) => {
		const refusals = watchCsp(page);
		const giscusRequests: string[] = [];
		page.on('request', (request) => {
			if (request.url().startsWith('https://giscus.app/')) giscusRequests.push(request.url());
		});
		await stubGiscus(page);

		const { href } = await newestPost(page);
		await page.waitForLoadState('networkidle');
		expectNoRefusals(refusals, `${href} on load`);
		expect(giscusRequests, 'nothing should load from giscus.app before the reader asks').toHaveLength(0);

		await page.getByRole('button', { name: 'Show comments' }).click();
		const frame = page.locator('iframe.giscus-frame');
		await expect.soft(frame, 'the comment frame should be attached after the click').toBeAttached();
		expectNoRefusals(refusals, `${href} after opening comments`);
		await expect(
			page.frameLocator('iframe.giscus-frame').locator('#stub'),
			'the comment frame should be allowed to load',
		).toBeVisible();
		await expect(page.getByRole('button', { name: 'Show comments' })).toHaveCount(0);
	});

	test('comments stay blocked outside the blog', async ({ page }) => {
		const refusals = watchCsp(page);
		await stubGiscus(page);
		await page.goto('/about/');
		await page.evaluate(() => {
			const script = document.createElement('script');
			script.src = 'https://giscus.app/client.js';
			document.body.append(script);
		});
		await expect
			.poll(() => refusals.length, { message: 'a page outside /blog/ should refuse the giscus.app loader' })
			.toBeGreaterThan(0);
		await expect(page.locator('iframe.giscus-frame')).toHaveCount(0);
	});

	test('the not-found page has one search box in the header and one in the body', async ({ page }) => {
		const refusals = watchCsp(page);
		// Cloudflare answers a missing address with the build's 404.html. The
		// local server does not, so the page is opened by its own address.
		const response = await page.goto('/404.html');
		expect(response?.ok(), 'the build should contain 404.html').toBe(true);
		await expect(page.locator('header .site-search input')).toHaveCount(1);
		await expect(page.locator('main .site-search input')).toHaveCount(1);
		await expect(page.locator('.site-search input')).toHaveCount(2);
		expectNoRefusals(refusals, 'the not-found page');
	});

	for (const path of ['/', '/blog/', '/tags/', '/projects/', '/about/', '/privacy/']) {
		test(`${path} loads with nothing refused`, async ({ page }) => {
			const refusals = watchCsp(page);
			const response = await page.goto(path);
			expect(response?.status(), `${path} should answer 200`).toBe(200);
			await expect(page.locator('header .site-search input')).toBeVisible();
			await page.waitForLoadState('networkidle');
			expectNoRefusals(refusals, path);
		});
	}

	// The second of the three DuckDB posts, which have `series` frontmatter.
	test('a post in a series links to its other parts', async ({ page, request }) => {
		const refusals = watchCsp(page);
		await page.goto('/blog/2026-10-31-rigorous-local-data-engineering-with-duckdb-and-dbt/');

		const series = page.locator('nav.series');
		await expect(series).toContainText('Part 2 of');
		await expect(series.locator('li[aria-current="page"]')).toHaveCount(1);
		await expect(series.locator('li[aria-current="page"] a'), 'the current part is not a link to itself').toHaveCount(0);

		const others = await series.locator('li a').evaluateAll((links) => links.map((a) => a.getAttribute('href')!));
		expect(others.length, 'the series box links to every other part').toBeGreaterThanOrEqual(2);
		for (const href of others) {
			expect((await request.get(href)).status(), `${href} should load`).toBe(200);
		}

		const next = page.locator('a.series-next');
		await expect(next).toContainText('Next in this series');
		expect(others, 'the next part is one of the parts listed').toContain(await next.getAttribute('href'));

		expectNoRefusals(refusals, 'series post');
	});
});
