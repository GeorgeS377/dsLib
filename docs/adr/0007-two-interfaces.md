---
status: accepted, expected to end
---

# Two interfaces, chosen for each request

The interface was redrawn while the first one was in use. Both are served from the same routes, chosen by a cookie: a template is looked for in `src/views/next/` and otherwise taken from `src/views/`. That let the redesign land one page at a time with a way back for anyone it surprised, at the cost of every page existing twice.

The second is now the default and the one being developed. When nobody uses the way back, delete `app.css`, the templates outside `next/`, `ui-flavour.js` and the suites pinned to `?ui=classic`.

## Consequences

- No route branches on which interface is showing, with one exception: the check-in page, which the second does not have.
- A template missing from `next/` is drawn with the first one's markup and the second one's stylesheet, which looks broken. A new page needs its template there from the start.
