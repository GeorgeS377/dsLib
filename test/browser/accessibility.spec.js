// Every page, in both themes, at two sizes, against WCAG 2.2 AA.
//
// axe finds the things a machine can be sure of: contrast, names, roles,
// target sizes. It is a floor and not a certificate — what it cannot judge is
// listed under "Checked by hand" in THEME.md.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { after, before, describe, it } from 'node:test';
import { DESKTOP, PHONE, openHarness } from './harness.js';

const axeSource = fs.readFileSync(
  createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
  'utf8',
);
const STANDARD = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

const PUBLIC_PAGES = [
  '/', '/?view=list', '/?q=zzzz', '/?category=1&available=1', '/books', '/books/1',
  '/categories', '/categories/istoria', '/authors', '/authors/1', '/nothing-here', '/staff/login',
];
const STAFF_PAGES = [
  '/staff', '/staff/search?q=ο', '/staff/books', '/staff/books/new', '/staff/books/1',
  '/staff/books/1/copies', '/staff/books/7/delete', '/staff/loans', '/staff/loans?status=overdue',
  '/staff/loans/checkout?q=ποι&copy=7', '/staff/borrowers', '/staff/borrowers/1',
  '/staff/borrowers/4/anonymize', '/staff/categories', '/staff/authors', '/staff/users',
  '/staff/settings', '/staff/settings/library', '/staff/announcements', '/staff/account',
];

let harness;
before(async () => { harness = await openHarness(); });
after(() => harness?.close());

async function inspect(page, url) {
  await page.goto(url);
  // The bar at the bottom of a phone lies over whatever is behind it at this
  // one scroll position, which axe reads as those targets being covered.
  await page.addStyleTag({ content: '.tabbar { position: static !important }' });
  await page.evaluate(axeSource);
  const { violations } = await page.evaluate(
    (tags) => window.axe.run(document, { runOnly: tags }),
    STANDARD,
  );
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  return [
    ...violations.flatMap(({ id, nodes }) => nodes.map((node) => `${id}: ${node.html.slice(0, 160)}`)),
    ...(sideways > 0 ? [`scrolls sideways by ${sideways}px`] : []),
  ];
}

for (const [size, viewport] of [['desktop', DESKTOP], ['phone', PHONE]]) {
  for (const theme of ['light', 'dark']) {
    describe(`${size}, ${theme}`, () => {
      for (const [staff, pages] of [[false, PUBLIC_PAGES], [true, STAFF_PAGES]]) {
        it(`${staff ? 'staff' : 'public'} pages`, async () => {
          // bypassCSP: axe is injected, which the site's own policy forbids.
          const page = await harness.open({ viewport, theme, staff, bypassCSP: true });
          const found = [];
          for (const url of pages) {
            for (const problem of await inspect(page, url)) found.push(`${url}  ${problem}`);
          }
          await page.context().close();
          assert.deepEqual(found, []);
        });
      }
    });
  }
}

describe('forms that were refused', () => {
  it('say what is wrong at the field itself, and start there', async () => {
    const page = await harness.open({ staff: true });
    await page.goto('/staff/books/new');
    await page.fill('[name=title]', 'Δοκιμή');
    await page.fill('[name=isbn]', '123');
    await page.click('main form button[type=submit].btn:not([data-repeatable-add])');

    const field = page.locator('#field-isbn');
    assert.equal(await field.getAttribute('aria-invalid'), 'true');
    assert.ok(await field.evaluate((el) => el === document.activeElement), 'the field has no focus');
    const described = await field.evaluate((el) =>
      el.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent.trim()));
    assert.equal(described.length, 2);
    assert.match(described[0], /ISBN-10/, 'the hint is not tied to the field');
    assert.match(described[1], /δεν είναι έγκυρο/, 'the error is not tied to the field');
    await page.context().close();
  });
});
