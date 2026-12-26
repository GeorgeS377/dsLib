# SQLite, through Node's own module

A school library is thousands of titles, a handful of librarians and one server that nobody is paid to look after. We use SQLite through `node:sqlite` instead of a database server or a native driver, so that there is no second service to keep running, nothing to compile after a Node upgrade, and a backup is a copied file.

## Consequences

- Node 24 or newer is required.
- Queries are synchronous and share the only thread, so a slow one stops the site for everyone. Busy queries have their plans pinned in `test/query-plans.test.js`.
- One process, one machine. All SQL is kept in `src/db/queries/` so that moving to PostgreSQL would be contained, if a library ever outgrows this.
