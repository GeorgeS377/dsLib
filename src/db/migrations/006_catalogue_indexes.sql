-- Indexes for the questions the catalogue actually asks.
--
-- Measured on 5,000 titles and 10,000 copies, the front page took 2.7 seconds,
-- nearly all of it spent on one line: "how many copies of this title are
-- available?". Two single-column indexes could answer it, book_id and status,
-- and SQLite chose status — so for every title on the page it walked every
-- available copy in the library.
--
-- One index holding both columns leaves nothing to choose between. It also
-- answers everything the two old ones did: book_id is its first column, and
-- the dashboard's counts by status read it without touching the table.

DROP INDEX idx_copy_status;
DROP INDEX idx_copy_book;
CREATE INDEX idx_copy_book_status ON copy (book_id, status);

-- The orders the catalogue is read in, ending in id because that is the
-- tie-break the queries use — so a page comes straight off the index with
-- nothing to sort. Partial, because a reader never sees an archived title and
-- staff see either the live ones or the archived ones, never a mixture.
--
-- idx_book_archived goes for the same reason idx_copy_status did: almost every
-- title has the same value there, so choosing it meant reading nearly all of
-- them and then sorting.
DROP INDEX idx_book_archived;

CREATE INDEX idx_book_live_title
  ON book (title_norm, id)
  WHERE archived_at IS NULL;

CREATE INDEX idx_book_live_newest
  ON book (created_at DESC, id DESC)
  WHERE archived_at IS NULL;

CREATE INDEX idx_book_archived_title
  ON book (title_norm, id)
  WHERE archived_at IS NOT NULL;
