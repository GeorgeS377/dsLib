#!/usr/bin/env node
// Seed a demo catalogue so the site can be reviewed with realistic content.
//
// What this does NOT create, deliberately:
//   * no staff account and no password — run `npm run create-admin` for that,
//     so no deployment ever starts with a known login;
//   * no borrowers and no loans — those describe real children.
//
// Safe to run more than once: titles already present are matched by ISBN or
// title and skipped. The titles are in scripts/demo-catalogue.js.
import process from 'node:process';
import { closeDatabase, getDatabase } from '../src/db/index.js';
import { migrate } from '../src/db/migrate.js';
import { seedCatalogue } from './demo-catalogue.js';

try {
  const db = getDatabase();
  migrate(db);
  const result = seedCatalogue(db);
  console.log(
    `Seeded demo catalogue: ${result.booksCreated} title(s), ` +
      `${result.copiesCreated} cop(ies), ${result.categoriesCreated} categor(ies).`,
  );
  if (result.booksCreated === 0) {
    console.log('(Nothing new — the demo titles were already present.)');
  }
  console.log('\nNo staff account was created. Run `npm run create-admin` to make one.');
  console.log('No borrowers or loans were created.');
} catch (error) {
  console.error(`Seeding failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  closeDatabase();
}
