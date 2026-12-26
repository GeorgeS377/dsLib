// How the catalogue's busiest queries are executed, not just what they return.
//
// A wrong index is invisible to every other test: the answers are right and a
// fifteen-title fixture is fast either way. On a real library of 5,000 titles
// the same mistake made the front page take 2.7 seconds, and SQLite runs on
// the only thread there is, so every other visitor waited too. These assert
// the plan itself, which does not depend on how fast the machine is.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { AVAILABLE_COPY, listBooks, recentBooks } from '../src/db/queries/books.js';
import { makeTestDb, seedTestCatalogue } from './helpers.js';

let db;
before(() => {
  db = makeTestDb();
  seedTestCatalogue(db);
});
after(() => db.close());

const planOf = (sql, ...params) =>
  db.all(`EXPLAIN QUERY PLAN ${sql}`, ...params).map((row) => row.detail).join('\n');

/** Run a query function against a stand-in that records the SQL it was given. */
function sqlFrom(run) {
  const seen = [];
  run({
    value: () => 10_000,
    all: (sql, ...params) => {
      seen.push({ sql, params });
      return [];
    },
  });
  return seen;
}

describe('query plans', () => {
  it('counts a title’s copies by title, never by walking every available copy', () => {
    const plan = planOf(
      `SELECT (SELECT COUNT(*) FROM copy c WHERE c.book_id = b.id AND ${AVAILABLE_COPY}) FROM book b`,
    );
    assert.match(plan, /SEARCH c USING .*\(book_id=\? AND status=\?\)/);
  });

  it('describes only the titles on the page, whichever filter or sort is used', () => {
    for (const filters of [
      {},
      { q: 'οδυσσεια' },
      { availableOnly: true },
      { sort: 'author' },
      { sort: 'year_desc', page: 50 },
    ]) {
      const [{ sql }] = sqlFrom((stub) => listBooks(stub, filters));
      assert.match(sql, /WHERE b\.id IN \(SELECT b\.id FROM book b [\s\S]*LIMIT \? OFFSET \?\)/);
    }
  });

  it('reads the default page and the newest titles off an index, without a sort', () => {
    const inner = (sql) => sql.match(/IN \((SELECT b\.id[\s\S]*?LIMIT \?(?: OFFSET \?)?)\)/)[1];
    const [page] = sqlFrom((stub) => listBooks(stub, {}));
    const [recent] = sqlFrom((stub) => recentBooks(stub, 8));
    for (const { sql, params } of [page, recent]) {
      const plan = planOf(inner(sql), ...params);
      assert.match(plan, /USING (COVERING )?INDEX idx_book_live_/, plan);
      assert.doesNotMatch(plan, /TEMP B-TREE/, plan);
    }
  });
});
