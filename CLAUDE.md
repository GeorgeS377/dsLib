# dsLib

A school library's website: a public catalogue, and a staff area for lending. Fastify, EJS and SQLite on Node 24, rendered on the server. Greek first.

The people who run it are teachers, a few times a term. The people in its database are children.

## Before you finish

Both suites green, by **exit code**: Node's `fail 0` line stays at 0 when a file crashes on load.

- `npm test`: everything but layout. Seconds.
- `npm run test:browser`: every page in Chromium against WCAG 2.2 AA, both themes, phone and desk. Run it after touching a template, `next.css` or `app.js`. Needs `npx playwright install chromium` once.

`npm run review` opens a throwaway library with every state in it (sign in `admin` / `admin`). Look at what you changed.

## Rules the code will not tell you

- **All SQL lives in `src/db/queries/`.** Whether a copy is available is `AVAILABLE_COPY` in `books.js`; reuse it.
- **Migrations are append-only.** An applied file is checksummed and the server refuses to start if it changed. Add the next number.
- **Writing a title means `rebuildSearchText`.** Greek search reads a folded copy of the record ([ADR 0002](docs/adr/0002-greek-search-column.md)).
- **SQLite runs on the only thread there is**, so a slow query stops the site for everyone. Pin a busy query's plan in `test/query-plans.test.js`; a fifteen-title fixture will not show you the problem.
- **Borrowers are children.** A name and a class is all that is stored ([ADR 0004](docs/adr/0004-minimum-borrower-data.md)), on `no-store` pages inside the staff scope. Keep names out of logs, audit details and anything public.
- **Staff routes register inside the protected scope** in `src/routes/staff/index.js`, which is what guards them. POST routes also take `csrf`.
- **Every string in the interface is a key** in `src/lib/i18n.js`, in Greek and English, with `one`/`other` where it counts something.
- **Style with classes.** The security policy blocks `style="…"` and inline script, and the element silently renders unstyled.
- **It works without JavaScript.** `app.js` makes a form or a link quicker; the form or the link already works.
- **New pages go in `src/views/next/`.** Templates outside it are the first interface: keep them working, build nothing new there.

## House style

Comments say **why**, in plain sentences, usually naming the thing that went wrong before. Match them. Test names read as a statement about the library: *does not let a page in flight undo a sign-out*.

## Where things are written down

- [`THEME.md`](THEME.md): colours, type, components, wording. Read before changing how anything looks or adding a component.
- [`GLOSSARY.md`](GLOSSARY.md): what a title, a copy and a borrower are, with the Greek for each. Read before naming anything.
- [`docs/adr/`](docs/adr/): why it is SQLite, why setup has no code, and the rest. Read before proposing to change one of them.
- [`docs/deploy.md`](docs/deploy.md): installing, updating, backups. Update it with anything that changes what an administrator does.

## Agent skills

### Issue tracker

Local markdown under `.scratch/<feature>/`; GitHub Issues is off. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical roles, unchanged, as a `Status:` line in each ticket. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.
