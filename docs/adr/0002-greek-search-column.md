# Search reads a folded copy of each title

SQLite folds case for ASCII only: `lower('ΟΔΥΣΣΕΙΑ')` comes back unchanged, and an ICU build would still leave accents and final sigma alone. So every title carries `search_text` and `title_norm`, written by `normalize()` in JavaScript, and a query goes through the same function before it is compared.

## Why not full-text search

SQLite's FTS5 folds Greek case but leaves the accents: with `unicode61
remove_diacritics 2`, *οδυσσευς* does not find *Οδυσσεύς*. It could index the
folded column instead, but its ordinary tokenizer only matches from the start of
a word and its trigram one needs three letters, where half-remembered fragments
are most of what is typed here. Comparing with `LIKE` reads every title, and on
5,000 of them that takes about five milliseconds.

## Consequences

- Anything that writes a title must call `rebuildSearchText`. `npm run reindex` repairs a database that was changed some other way.
- `normalize()` exists twice, because the browser needs it for suggestions and there is no build step to share it. A test holds the copies together.
- Matching inside words brings in the unexpected (*ιλιάδ-* is in *Χιλιάδες*), so results are ordered by how well they match.
