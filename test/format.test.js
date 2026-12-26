// Dates, initials and names, as a person reads them.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import {
  CLOTH_COLOURS,
  clothFor,
  daysLate,
  fieldState,
  firstLetter,
  formatDate,
  initials,
  languageName,
} from '../src/lib/format.js';

describe('dates', () => {
  it('puts the day first in either language', () => {
    assert.equal(formatDate('2027-01-09T23:59:59.999Z', 'el'), '09/01/2027');
    assert.equal(formatDate('2027-01-09T23:59:59.999Z', 'en'), '09/01/2027');
  });

  it('shows the day a loan is due, not the one after', () => {
    // Due dates are the last instant of a day in UTC, which in Athens is
    // already tomorrow.
    assert.equal(formatDate('2027-07-15T23:59:59.999Z', 'el'), '15/07/2027');
  });

  it('shows nothing where there is no date', () => {
    for (const value of [null, undefined, '', 'χθες']) assert.equal(formatDate(value, 'el'), '');
  });

  it('counts a loan late from the day after it was due', () => {
    const due = '2027-01-15T23:59:59.999Z';
    assert.equal(daysLate(due, new Date('2027-01-10T09:00:00Z')), 0);
    assert.equal(daysLate(due, new Date('2027-01-15T09:00:00Z')), 0);
    assert.equal(daysLate(due, new Date('2027-01-16T00:00:01Z')), 1);
    assert.equal(daysLate(due, new Date('2027-02-15T12:00:00Z')), 31);
  });
});

describe('names', () => {
  it('takes two initials, and drops the accent a lone capital does not carry', () => {
    assert.equal(initials('Μαρία Λιβαδά'), 'ΜΛ');
    assert.equal(initials('Όμηρος'), 'Ο');
    assert.equal(initials('Άλκη Ζέη'), 'ΑΖ');
    assert.equal(initials('Antoine de Saint-Exupéry'), 'AD');
    assert.equal(initials('  '), '');
    assert.equal(initials(null), '');
  });

  it('files a name under a letter whatever it starts with', () => {
    assert.equal(firstLetter('Ἀριστοτέλης'), 'Α');
    assert.equal(firstLetter('«Ανώνυμος»'), 'Α');
    assert.equal(firstLetter('---'), '#');
  });

  it('names a language from its code, and leaves a name as it was typed', () => {
    assert.equal(languageName('el', 'el'), 'Ελληνικά');
    assert.equal(languageName('EN', 'en'), 'English');
    assert.equal(languageName('Γαλλικά', 'el'), 'Γαλλικά');
    assert.equal(languageName(null, 'el'), '');
  });
});

describe('cloth', () => {
  it('gives a title one of the colours there are, always the same one', () => {
    const css = fs.readFileSync(new URL('../src/public/css/next.css', import.meta.url), 'utf8');
    for (let n = 1; n <= CLOTH_COLOURS; n += 1) assert.ok(css.includes(`--cloth-${n}:`));
    assert.ok(!css.includes(`--cloth-${CLOTH_COLOURS + 1}:`), 'a colour nothing will ever use');

    const seen = new Set(Array.from({ length: 50 }, (_, id) => clothFor(id)));
    assert.deepEqual([...seen].sort(), [1, 2, 3, 4, 5, 6]);
    assert.equal(clothFor(17), clothFor(17));
  });
});

describe('fieldState', () => {
  it('points at a hint and an error only when they are there', () => {
    assert.equal(fieldState('isbn'), '');
    assert.equal(fieldState('isbn', { hint: true }), 'aria-describedby="isbn-hint"');
    assert.equal(
      fieldState('isbn', { error: 'invalid_isbn', hint: true }),
      'aria-invalid="true" aria-describedby="isbn-hint isbn-error"',
    );
  });
});
