// The commands package.json advertises, checked against what is really there.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { openDatabase } from '../src/db/index.js';
import { migrate } from '../src/db/migrate.js';
import { createBook, listBooks } from '../src/db/queries/books.js';
import { cleanupDir, testConfig } from './helpers.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { scripts } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

describe('npm scripts', () => {
  it('point only at files that exist', () => {
    // `npm run reindex` was documented, listed here, and missing from the
    // repository: nobody finds that out until the day they need it.
    for (const [name, command] of Object.entries(scripts)) {
      for (const [file] of command.matchAll(/(?:src|scripts)\/[\w./-]+\.js/g)) {
        assert.ok(fs.existsSync(path.join(root, file)), `npm run ${name} runs ${file}, which is missing`);
      }
    }
  });

  it('reindex makes a hand-edited title findable again', () => {
    const { config, dir } = testConfig();
    let db = openDatabase(config.databasePath);
    migrate(db);
    const id = createBook(db, { title: 'Οδύσσεια' });
    db.run("UPDATE book SET title = 'Ιλιάδα' WHERE id = ?", id);
    assert.equal(listBooks(db, { q: 'ιλιαδα' }).total, 0);
    db.close();

    const output = execFileSync(process.execPath, ['scripts/reindex-search.js'], {
      cwd: root,
      env: { ...process.env, NODE_ENV: 'test', DATABASE_PATH: config.databasePath },
      encoding: 'utf8',
    });
    assert.match(output, /1 title /);

    db = openDatabase(config.databasePath);
    assert.equal(listBooks(db, { q: 'ιλιαδα' }).total, 1);
    db.close();
    cleanupDir(dir);
  });
});
