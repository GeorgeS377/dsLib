// db.cached(): the filter lists are remembered, and never remembered wrongly.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { openDatabase } from '../src/db/index.js';
import { migrate } from '../src/db/migrate.js';
import { archiveBook, createBook } from '../src/db/queries/books.js';
import { createCategory, deleteCategory } from '../src/db/queries/categories.js';
import { AUTHOR_FILTER_LIMIT, catalogueFacets } from '../src/db/queries/facets.js';
import { cleanupDir, makeTestDb, testConfig } from './helpers.js';

describe('db.cached', () => {
  let db;
  before(() => { db = makeTestDb(); });
  after(() => db.close());

  const names = () => catalogueFacets(db).categories.map((c) => `${c.name} ${c.book_count}`);

  it('answers from memory until something changes', () => {
    let asked = 0;
    const ask = () => db.cached('question', () => (asked += 1));
    ask();
    ask();
    assert.equal(asked, 1);
    createCategory(db, { name: 'Ποίηση' });
    ask();
    assert.equal(asked, 2);
  });

  it('follows every change to the catalogue, including one made by a cascade', () => {
    const { id } = createCategory(db, { name: 'Ιστορία' });
    assert.deepEqual(names(), []);
    const book = createBook(db, { title: 'Ένα', categoryIds: [id] });
    assert.deepEqual(names(), ['Ιστορία 1']);
    archiveBook(db, book);
    assert.deepEqual(names(), []);
    createBook(db, { title: 'Δύο', categoryIds: [id] });
    assert.deepEqual(names(), ['Ιστορία 1']);
    deleteCategory(db, id);
    assert.deepEqual(names(), []);
  });

  it('keeps nothing learned inside a transaction that was rolled back', () => {
    const count = () => db.cached('count', () => db.value('SELECT COUNT(*) FROM category'));
    const before = count();
    assert.throws(() =>
      db.transaction(() => {
        createCategory(db, { name: 'Προσωρινή' });
        assert.equal(count(), before + 1);
        throw new Error('changed my mind');
      }),
    );
    assert.equal(count(), before);
  });

  it('notices a change made by another process', () => {
    const { config, dir } = testConfig();
    const site = openDatabase(config.databasePath);
    migrate(site);
    const script = openDatabase(config.databasePath);
    assert.equal(catalogueFacets(site).authorTotal, 0);
    createBook(script, { title: 'Από αλλού', authorNames: ['Κάποιος'] });
    assert.equal(catalogueFacets(site).authorTotal, 1);
    script.close();
    site.close();
    cleanupDir(dir);
  });
});

describe('the author filter in a large library', () => {
  it('offers the best-stocked authors, and any that is already chosen', () => {
    const db = makeTestDb();
    for (let i = 0; i < AUTHOR_FILTER_LIMIT + 10; i += 1) {
      const name = `Συγγραφέας ${String(i).padStart(3, '0')}`;
      createBook(db, { title: `Πρώτο ${i}`, authorNames: [name] });
      if (i >= 10) createBook(db, { title: `Δεύτερο ${i}`, authorNames: [name] });
    }
    const all = catalogueFacets(db);
    assert.equal(all.authors.length, AUTHOR_FILTER_LIMIT);
    assert.equal(all.authorTotal, AUTHOR_FILTER_LIMIT + 10);
    assert.ok(all.authors.every((author) => author.book_count === 2));

    const minor = db.value("SELECT id FROM author WHERE name = 'Συγγραφέας 003'");
    const withChoice = catalogueFacets(db, { selectedAuthors: [minor] }).authors;
    assert.equal(withChoice.length, AUTHOR_FILTER_LIMIT + 1);
    assert.equal(withChoice[0].id, minor, 'the list is no longer alphabetical');
    db.close();
  });
});
