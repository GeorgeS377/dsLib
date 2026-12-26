# Changelog

What is different for the people who use dsLib and the people who run it.

## Unreleased

### For whoever runs the server

Update as usual: [docs/deploy.md](docs/deploy.md#updating). Then:

- **Generate the Nginx site again** (`npm run deploy:config`) and compare it with
  yours. The old one sent a second, different `Cache-Control` and refused large
  photos before the application could explain why.
- **Take a fresh backup.** Earlier ones do not contain the library's own icon.
- There is a new setting, `RATE_LIMIT_PER_MINUTE`. Its default suits a school.
- One migration runs at startup. It only rebuilds indexes and takes a moment.

### Added

- Titles without a cover image are drawn bound in cloth with a paper label.
- Filters in force are listed over the results, each with its own way off.
- Searches answer best match first.
- Overdue loans on the first staff page, with how late they are and a button to
  close them.
- A bar at the bottom of the phone for the public catalogue.
- An index of letters on the authors page, once there are enough to need one.
- `npm run review`, a throwaway library to look at.
- `npm run test:browser`, and both suites on GitHub for every pull request.
- [THEME.md](THEME.md), [GLOSSARY.md](GLOSSARY.md),
  [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/adr/](docs/adr/).

### Changed

- The filters stand beside the books and no longer above them.
- A title's page opens with whether it is in and on which shelf.
- Loans, copies and a reader's history are cards on a phone. The Return button
  used to be off the side of the screen.
- Dates read 26/12/2026.
- The author filter lists the forty best-stocked authors and links to the rest.

### Fixed

- The front page took 2.7 seconds on a library of 5,000 titles, and kept everyone
  else waiting meanwhile. It takes about 5 milliseconds.
- WebP covers were offered and then always refused.
- Back, after searching as you type, returned to the same page for ever.
- After an update, returning visitors saw the new pages with the old stylesheet
  for up to a week.
- A classroom opening the catalogue together was told to slow down: every image
  counted towards the limit.
- `npm run reindex` ran a file that was not there.
- Undoing a restore lost every cover image.
- Deleting an author with no books led to a page that does not exist.
- Text on blue buttons, grey notes and field borders were too faint to read
  comfortably, and hints and errors were not announced with their fields.

### Security

- Pressing Back after signing out showed readers' names again. Staff pages are no
  longer kept by the browser.
- A small image file claiming to be enormous could stop the server. On a library
  not yet set up, anyone could send one.
- A page still loading while somebody signed out could sign them back in.
- 34 advisories in dependencies, 29 of them high.
