# Contributing

dsLib is small and means to stay that way. Its users are pupils looking for a
book and teachers who open it a few times a term, and the server it runs on is
usually looked after by whoever had time. Most good changes make it simpler for
one of the three.

## Getting it running

You need Node 24 and nothing else.

```bash
npm install
npm run review        # http://localhost:3100, sign in admin / admin
```

That is a complete library in a temporary directory. Break it as you like: it is
gone when you press Ctrl+C.

To work on it with your own data and automatic restarts, follow
[Development setup](README.md#development-setup) in the README.

## Before you open a pull request

```bash
npm test
npx playwright install chromium     # once
npm run test:browser                # after touching a template, CSS or app.js
```

Both have to pass, and a fix comes with a test that fails without it.

- [ ] Works with JavaScript off. The script makes things quicker, never possible.
- [ ] Looked at on a phone (390px) and in the dark theme.
- [ ] New interface text is in `src/lib/i18n.js` in both languages.
- [ ] Anything an administrator does differently is in `docs/deploy.md`.

## Where things go

| To change | Look in |
|---|---|
| How something looks | [`THEME.md`](THEME.md), then `src/public/css/next.css` |
| A page | `src/views/next/`, and its route in `src/routes/` |
| What is asked of the database | `src/db/queries/`, one file per subject |
| The schema | A new file in `src/db/migrations/`. Never edit one that has run |
| A word used for something | [`GLOSSARY.md`](GLOSSARY.md) |

## Things that look odd and are on purpose

- **No build step.** The files are served as they are written.
  [ADR 0006](docs/adr/0006-no-build-step.md)
- **No field for a pupil's email, phone or birthday**, and none will be added.
  [ADR 0004](docs/adr/0004-minimum-borrower-data.md)
- **No "on loan" status on a copy.** It is worked out from the loans.
  [ADR 0003](docs/adr/0003-availability-is-derived.md)
- **Two of every template.** The old interface is still there for whoever wants
  it. Build new things in `next/` only. [ADR 0007](docs/adr/0007-two-interfaces.md)

If you want to change one of these, say so before writing the code.

## Style

Comments explain why, not what, and often name the thing that went wrong before.
Commit messages say what is different for somebody using it.

## Security

Found a way in, or a way to see readers' names? Please do not open an issue.
Write to the maintainer privately through their GitHub profile.
