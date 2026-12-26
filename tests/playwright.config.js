import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

/**
 * Config for the site's own feature checks (tests/site-features.spec.ts).
 *
 * The slopstopper checks prove that pages load. These prove that the features
 * on them work under the headers the site ships, so the build is served by
 * `slopstopper serve`, which applies public/_headers (CSP included).
 *
 * Build first (`npm run build`). Set SITE_TEST_URL to test a server that is
 * already running, such as a deployed preview.
 */
const PORT = process.env.SITE_TEST_PORT || '8090';
const external = process.env.SITE_TEST_URL;

export default defineConfig({
	testDir: '.',
	testMatch: 'site-features.spec.ts',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: 0,
	reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
	use: {
		baseURL: external || `http://localhost:${PORT}`,
		trace: 'off',
	},
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	webServer: external
		? undefined
		: {
				command: 'slopstopper serve',
				// The server looks for the build (dist/client) from the repo root.
				cwd: fileURLToPath(new URL('..', import.meta.url)),
				env: { PORT },
				url: `http://localhost:${PORT}`,
				reuseExistingServer: !process.env.CI,
				timeout: 30_000,
			},
});
