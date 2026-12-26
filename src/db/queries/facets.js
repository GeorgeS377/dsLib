// What the filter panel offers: the categories, authors, years and languages
// the public catalogue actually contains.
//
// The same for every visitor and shown on the two busiest pages, so each list
// is worked out once and kept until the catalogue changes — see db.cached().
import { listPublicAuthors } from './authors.js';
import { distinctLanguages, distinctYears } from './books.js';
import { listPublicCategories } from './categories.js';

/**
 * How many authors the panel lists. A school library passes a thousand quite
 * easily, and a thousand checkboxes is a slow page that nobody reads to the
 * end of. The rest are one link away, on the authors page.
 */
export const AUTHOR_FILTER_LIMIT = 40;

/**
 * @param {import('../index.js').Database} db
 * @param {{ selectedAuthors?: number[] }} [options] Authors already filtered
 *   by. Always listed, however few books they have: a filter that is on and
 *   cannot be seen is one that cannot be switched off.
 */
export function catalogueFacets(db, { selectedAuthors = [] } = {}) {
  const everyAuthor = db.cached('facets.authors', () => listPublicAuthors(db));

  return {
    categories: db.cached('facets.categories', () => listPublicCategories(db)),
    authors: authorsToOffer(db, everyAuthor, selectedAuthors),
    authorTotal: everyAuthor.length,
    years: db.cached('facets.years', () => distinctYears(db)),
    languages: db.cached('facets.languages', () => distinctLanguages(db)),
  };
}

/** The best-stocked authors plus the chosen ones, back in alphabetical order. */
function authorsToOffer(db, everyAuthor, selected) {
  if (everyAuthor.length <= AUTHOR_FILTER_LIMIT) return everyAuthor;

  const leading = db.cached(
    'facets.leadingAuthors',
    () =>
      new Set(
        [...everyAuthor]
          .sort((a, b) => b.book_count - a.book_count)
          .slice(0, AUTHOR_FILTER_LIMIT)
          .map((author) => author.id),
      ),
  );
  return everyAuthor.filter((author) => leading.has(author.id) || selected.includes(author.id));
}
