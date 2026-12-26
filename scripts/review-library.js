// A complete library that exists for as long as something is looking at it.
//
// The application, running for real against a temporary database: the demo
// catalogue, a few readers, loans in every state, notices, and one
// administrator. Used by scripts/review-server.js, for a person with a
// browser, and by test/browser/, for a browser with no person.
//
// Everything lives in a temp directory. It never touches data/library.db.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { openDatabase } from '../src/db/index.js';
import { migrate } from '../src/db/migrate.js';
import { createBook } from '../src/db/queries/books.js';
import { createBorrower } from '../src/db/queries/borrowers.js';
import { createCopies } from '../src/db/queries/copies.js';
import { checkOut } from '../src/db/queries/loans.js';
import { createAnnouncement } from '../src/db/queries/announcements.js';
import { createStaffUser } from '../src/db/queries/staff.js';
import { seedCatalogue } from './demo-catalogue.js';

// Deliberately trivial, and safe only because of what this is: a throwaway
// database in a temp directory, bound to 127.0.0.1. The rules that would
// reject this password live at the sign-in route and in
// scripts/create-admin.js, which is where they belong — nothing here relaxes
// them for the real application.
export const USERNAME = 'admin';
export const PASSWORD = 'admin';

/**
 * Build it and start listening.
 *
 * @param {{ port?: number, logger?: object | false }} [options] Port 0 takes
 *   any free one.
 * @returns {Promise<{ url: string, dir: string, db: object, close: () => Promise<void> }>}
 */
export async function openReviewLibrary({ port = 3100, logger } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dslib-review-'));
  const config = loadConfig({
    NODE_ENV: 'development',
    SESSION_SECRET: 'review-server-secret-that-is-long-enough-32',
    DATABASE_PATH: path.join(dir, 'review.db'),
    UPLOAD_DIR: path.join(dir, 'uploads'),
    LIBRARY_NAME: 'Σχολική Βιβλιοθήκη',
    DEFAULT_LANG: 'el',
    // 0 means "any free port" to listen() below, and nothing to the config.
    PORT: String(port || 3100),
    RATE_LIMIT_PER_MINUTE: '100000',
  });

  const db = openDatabase(config.databasePath);
  migrate(db);

  const staff = await createStaffUser(db, {
    username: USERNAME,
    password: PASSWORD,
    displayName: 'Μαρία Λιβαδά',
    role: 'admin',
  });

  // The demo catalogue, plus the states it does not cover: a class set, a title
  // with everything out, and one whose copies were never entered.
  seedCatalogue(db);
  const titleId = (title) => db.value('SELECT id FROM book WHERE title = ?', title);
  const prince = titleId('Ο Μικρός Πρίγκιπας');
  createCopies(db, prince, 24, { shelfLocation: 'Π1-05' });
  createBook(db, { title: 'Ανθολόγιο Λογοτεχνικών Κειμένων', authorNames: ['Συλλογικό έργο'] });

  // A couple of notices, including one still unpublished, so the front page
  // shows the panel and the staff page shows both states.
  createAnnouncement(db, {
    title: 'Ωράριο λειτουργίας',
    body: 'Δευτέρα έως Παρασκευή, 08:30–14:00. Τα διαλείμματα η βιβλιοθήκη είναι ανοιχτή.',
  });
  createAnnouncement(db, {
    title: 'Κανονισμός δανεισμού',
    body: 'Κάθε μαθητής κρατάει έως δύο βιβλία για δύο εβδομάδες.',
  });
  createAnnouncement(db, {
    title: 'Λέσχη ανάγνωσης — Νοέμβριος',
    body: 'Ανακοινώνεται στα τμήματα την επόμενη εβδομάδα.',
    isPublished: false,
  });

  const reader = (displayName, schoolClass) => createBorrower(db, { displayName, schoolClass }).id;
  const odysseas = reader('Οδυσσέας Μαρής', 'Β2');
  const maria = reader('Μαρία Παπαδοπούλου', 'Γ1');
  const eleni = reader('Ελένη Κωστοπούλου', 'Α1');
  reader('Νίκος Στεφάνου', 'Α3');

  // Current loans, and two that are late by different amounts, so the overdue
  // states show. Relative to today: fixed dates stop being late, or become
  // absurdly so, depending on when this is run.
  const lend = (bookId, borrowerId, daysAgo = 0) => {
    const copy = db.get(
      `SELECT id FROM copy WHERE book_id = ? AND status = 'available'
         AND id NOT IN (SELECT copy_id FROM loan WHERE returned_at IS NULL)`,
      bookId,
    );
    const { id } = checkOut(db, { copyId: copy.id, borrowerId, loanDays: 14, staffUserId: staff.id });
    if (daysAgo === 0) return;
    const back = (iso) => new Date(new Date(iso) - daysAgo * 86_400_000).toISOString();
    const loan = db.get('SELECT loaned_at, due_at FROM loan WHERE id = ?', id);
    db.run('UPDATE loan SET loaned_at = ?, due_at = ? WHERE id = ?', back(loan.loaned_at), back(loan.due_at), id);
  };
  lend(titleId('Ιλιάδα'), odysseas);
  lend(titleId('Frankenstein'), odysseas, 4);
  lend(prince, maria, 23);
  lend(titleId('Αντιγόνη'), eleni);

  const app = await buildApp({ config, db, logger });
  const url = await app.listen({ port, host: '127.0.0.1' });

  return {
    url,
    dir,
    db,
    async close() {
      await app.close();
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}
