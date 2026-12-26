// The catalogue as somebody uses it: searching, filtering, going back.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { DESKTOP, PHONE, openHarness } from './harness.js';

let harness;
before(async () => { harness = await openHarness(); });
after(() => harness?.close());

const titles = (page) => page.locator('[data-live-results] .tile__title').allTextContents();
const settled = (page) => page.waitForSelector('[data-live-results][aria-busy="false"]');
const isChecked = (page, name) => page.locator(`[name="${name}"]`).first().isChecked();

describe('searching and filtering in place', () => {
  it('Back undoes one step at a time, and leaves the site when there are none left', async () => {
    // It used to add a step each time it was pressed, so it never got anywhere.
    const page = await harness.open();
    await page.goto('/categories');
    await page.goto('/');
    const everything = await titles(page);

    await page.locator('[name=q][type=search]').pressSequentially('ιλιαδ', { delay: 20 });
    await page.waitForURL('**/?q=*');
    await settled(page);
    assert.equal((await titles(page))[0], 'Ιλιάδα', 'the best match is not first');
    assert.match(await page.locator('h1').textContent(), /ιλιαδ/, 'the heading is out of date');

    await page.goBack();
    await page.waitForFunction(() => window.location.search === '');
    await page.waitForFunction((n) => document.querySelectorAll('.tile').length === n, everything.length);
    assert.deepEqual(await titles(page), everything);
    assert.equal(await page.inputValue('[name=q][type=search]'), '', 'the box still says the old search');

    await page.goBack();
    await page.waitForURL('**/categories');
    assert.deepEqual(page.problems, []);
    await page.context().close();
  });

  it('makes one step in history of a search, however it was typed', async () => {
    const page = await harness.open();
    await page.goto('/');
    const before = await page.evaluate(() => window.history.length);
    for (const part of ['ο', 'δ', 'υ']) {
      await page.locator('[name=q][type=search]').pressSequentially(part);
      await page.waitForFunction((q) => new URLSearchParams(window.location.search).get('q')?.endsWith(q), part);
    }
    assert.equal(await page.evaluate(() => window.history.length), before + 1);
    await page.context().close();
  });

  it('unticks a filter in the panel when it is taken off above the results', async () => {
    const page = await harness.open();
    await page.goto('/');
    await page.locator('[name=category]').first().check();
    await page.locator('[name=available]').check();
    await page.click('.filter-actions button');
    await page.waitForURL('**/?*category=*');
    await settled(page);
    assert.equal(await page.locator('.chip--link').count(), 2);

    await page.locator('.chip--link').first().click();
    await page.waitForFunction(() => !window.location.search.includes('category'));
    await settled(page);
    assert.equal(await isChecked(page, 'category'), false, 'the box is still ticked');
    assert.equal(await isChecked(page, 'available'), true, 'the other filter went with it');
    await page.context().close();
  });

  it('keeps the keyboard where it was when the results change under it', async () => {
    const page = await harness.open();
    await page.goto('/');
    await page.locator('.segmented__item', { hasText: 'Λίστα' }).focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector('.book-list');
    await settled(page);
    assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Λίστα');

    await page.locator('a[rel=next]').focus();
    await page.keyboard.press('Enter');
    await page.waitForURL('**page=2**');
    await settled(page);
    assert.ok(
      await page.evaluate(() => document.activeElement.closest('[data-live-results]') !== null),
      'the focus went back to the top of the page',
    );
    await page.context().close();
  });

  it('says how many there are when they change', async () => {
    const page = await harness.open();
    await page.goto('/');
    await page.locator('[name=q][type=search]').fill('ιλιαδα');
    await page.waitForURL('**/?q=*');
    await settled(page);
    const spoken = page.locator('[data-live-results]').locator('xpath=preceding-sibling::*[@role="status"]');
    assert.match(await spoken.textContent(), /1–1 από 1/);
    await page.context().close();
  });

  it('goes to the page properly when the server refuses', async () => {
    const page = await harness.open();
    await page.goto('/');
    // The in-page request fails; the navigation that follows does not.
    await page.route('**/?q=*', (route) =>
      route.request().isNavigationRequest() ? route.continue() : route.fulfill({ status: 503, body: '' }));
    await page.locator('[name=q][type=search]').fill('ιλιαδα');
    await page.waitForLoadState('load');
    await page.waitForFunction(() => document.querySelectorAll('.tile').length === 1);
    assert.deepEqual(await titles(page), ['Ιλιάδα']);
    await page.context().close();
  });
});

describe('without JavaScript', () => {
  it('filters, pages and switches view with plain links and forms', async () => {
    const page = await harness.open({ javaScriptEnabled: false });
    await page.goto('/');
    await page.locator('[name=category]').first().check();
    await page.click('.filter-actions button');
    await page.waitForURL(/category=\d+/);
    assert.ok(!page.url().includes('q='), 'an empty search was put in the address');
    assert.equal(await page.locator('.chip--link').count(), 1);
    await page.locator('.chip--link').click();
    await page.waitForURL((url) => !url.search.includes('category'));
    await page.locator('.segmented__item', { hasText: 'Λίστα' }).click();
    await page.waitForURL('**/*view=list*');
    assert.equal(await page.locator('.book-list').count(), 1);
    await page.context().close();
  });

  it('leaves the filters open on a phone, where nothing could reopen them', async () => {
    const page = await harness.open({ viewport: PHONE, javaScriptEnabled: false });
    await page.goto('/');
    assert.ok(await page.locator('[name=category]').first().isVisible());
    await page.context().close();
  });
});

describe('on a phone', () => {
  it('shows a book before the first scroll is over', async () => {
    const page = await harness.open({ viewport: PHONE });
    await page.goto('/');
    const top = (await page.locator('.tile').first().boundingBox()).y;
    assert.ok(top < PHONE.height, `the first book is ${Math.round(top)}px down`);
    await page.context().close();
  });

  it('keeps the three ways into the catalogue in reach', async () => {
    const page = await harness.open({ viewport: PHONE });
    await page.goto('/');
    for (const name of ['Κατάλογος', 'Κατηγορίες', 'Συγγραφείς']) {
      assert.ok(await page.locator('.tabbar').getByText(name).isVisible(), `${name} is out of reach`);
    }
    const wide = await harness.open({ viewport: DESKTOP });
    await wide.goto('/');
    assert.equal(await wide.locator('.tabbar').isVisible(), false);
    await page.context().close();
    await wide.context().close();
  });
});

describe('a shared computer', () => {
  it('shows nobody’s name when Back is pressed after signing out', async () => {
    const page = await harness.open();
    await page.goto('/staff/login');
    await page.fill('[name=username]', 'admin');
    await page.fill('[name=password]', 'admin');
    await page.click('main button[type=submit]');
    await page.waitForURL('**/staff');
    await page.goto('/staff/borrowers');
    assert.match(await page.locator('main').textContent(), /Οδυσσέας Μαρής/);
    await page.click('.bar__out--button');
    await page.waitForURL((url) => !url.pathname.startsWith('/staff/borrowers'));
    await page.goBack();
    await page.waitForLoadState('load');
    assert.doesNotMatch(await page.locator('body').textContent(), /Οδυσσέας Μαρής/);
    await page.context().close();
  });
});
