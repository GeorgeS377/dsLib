// A throwaway server for looking at the interface in a browser.
//
// The real development database has no seeded account by design — nobody
// should be able to sign in to a deployed library with a password that lives
// in the source tree. That makes it awkward to look at a staff page while
// building one, so this runs the app against a temporary library instead; see
// scripts/review-library.js for what is in it.
//
//   npm run review            → http://localhost:3100
//   npm run review -- 3200    → a different port
import process from 'node:process';
import { PASSWORD, USERNAME, openReviewLibrary } from './review-library.js';

const port = Number(process.argv[2]) || 3100;
const library = await openReviewLibrary({ port });

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    library.close().finally(() => process.exit(0));
  });
}

console.log(`
  Review server      http://localhost:${port}
  First interface    http://localhost:${port}/?ui=classic
  Sign in            ${USERNAME} / ${PASSWORD}

  Temporary library  ${library.dir} (removed on exit)
`);
