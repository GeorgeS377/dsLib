#!/usr/bin/env node
// Rebuild the search index for every title.
//
//   npm run reindex
//
// Search reads a normalized copy of each record (book.search_text), written
// whenever a title is saved. Nothing in the application lets the two drift, so
// this is for the times something outside it did: a row edited by hand with the
// sqlite3 command, an import, or a change to src/lib/normalize.js that alters
// how every existing title should be folded.
//
// Safe while the site is running: it is one transaction, and readers keep
// seeing the old index until it commits.
import process from 'node:process';
import { closeDatabase, getDatabase } from '../src/db/index.js';
import { migrate } from '../src/db/migrate.js';
import { rebuildAllSearchText } from '../src/db/queries/books.js';

try {
  const db = getDatabase();
  migrate(db);
  const started = performance.now();
  const count = rebuildAllSearchText(db);
  const ms = Math.round(performance.now() - started);
  console.log(`Rebuilt the search index for ${count} title${count === 1 ? '' : 's'} in ${ms} ms.`);
} catch (error) {
  console.error(`Reindex failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  closeDatabase();
}
