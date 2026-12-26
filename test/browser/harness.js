// A real browser looking at a real library.
//
// `npm test` has no layout engine and no JavaScript in the page, so it cannot
// see a button that is unreadable, a page that scrolls sideways on a phone, or
// a script that was never loaded. Every one of those has happened here. These
// suites can.
//
//   npx playwright install chromium     # once
//   npm run test:browser
import { chromium } from 'playwright';
import { PASSWORD, USERNAME, openReviewLibrary } from '../../scripts/review-library.js';

export const DESKTOP = { width: 1280, height: 860 };
export const PHONE = { width: 390, height: 844 };

/**
 * Open a library and a browser for one suite.
 *
 * Signing in happens once and is shared, because the sign-in form is rate
 * limited here exactly as it is in production.
 */
export async function openHarness() {
  const library = await openReviewLibrary({ port: 0, logger: false });
  const browser = await chromium.launch();

  const door = await browser.newContext({ locale: 'el-GR', baseURL: library.url });
  const page = await door.newPage();
  await page.goto('/staff/login');
  await page.fill('[name=username]', USERNAME);
  await page.fill('[name=password]', PASSWORD);
  await page.click('main button[type=submit]');
  await page.waitForURL('**/staff');
  const signedIn = await door.storageState();
  await door.close();

  return {
    library,

    /**
     * A new page in a browser of its own. Anything the page logs as an error
     * is collected in `page.problems`.
     */
    async open({ viewport = DESKTOP, theme = 'light', staff = false, ...options } = {}) {
      const context = await browser.newContext({
        viewport,
        locale: 'el-GR',
        baseURL: library.url,
        ...(staff ? { storageState: signedIn } : {}),
        ...options,
      });
      await context.addCookies([{ name: 'theme', value: theme, url: library.url }]);
      const tab = await context.newPage();
      tab.problems = [];
      tab.on('pageerror', (error) => tab.problems.push(error.message));
      tab.on('console', (message) => {
        if (message.type() === 'error') tab.problems.push(message.text());
      });
      return tab;
    },

    async close() {
      await browser.close();
      await library.close();
    },
  };
}
