# Theme

How dsLib looks, why, and how to add to it without it coming apart.

The values live in [`src/public/css/next.css`](src/public/css/next.css), section
1. This file explains them. `test/theme.test.js` checks that the two agree and
that every pair of colours below is readable, in both themes, so neither can
drift from the other unnoticed.

- [Who it is for](#who-it-is-for)
- [Principles](#principles)
- [Colour](#colour)
- [Type](#type)
- [Space, shape and depth](#space-shape-and-depth)
- [Layout](#layout)
- [Components](#components)
- [Motion](#motion)
- [Accessibility](#accessibility)
- [Words](#words)
- [Adding to it](#adding-to-it)

---

## Who it is for

A pupil who wants to know whether a book is in and where it is. A teacher who
runs the library a few times a term, between other things, on a shared computer
or a phone, and has forgotten where everything is since the last time.

Neither is here for the software. The interface is a good school library
assistant: quick, plain-spoken, and gone when the question is answered.

## Principles

1. **The books are the colourful thing.** Everything else is paper, ink and one
   blue. When something new wants a colour, the answer is almost always no.
2. **Answer the question first.** A title's page opens with whether it is in and
   on which shelf. The staff home opens with a search box, then what is late.
3. **Nothing is hidden behind a control that has to be discovered.** No menu
   button. On a phone the everyday pages sit in a bar at the bottom.
4. **It works before the script loads, and without it.** Every filter is a form
   and every switch is a link. Script makes them quicker, never possible.
5. **Greek first.** Nothing is set in capitals, because Greek loses its accents
   in them: *Βήμα* becomes *ΒΗΜΑ*, which is a misspelling and not a style.

## Colour

Every colour is a custom property. A template never names a colour, and a rule
outside section 1 never contains a hex value for one that has a token.

### What each one means

| Token | Light | Dark | Use it for |
|---|---|---|---|
| `--blue` | `#0086d4` | `#3aa8e8` | The focus ring. Lines and edges, never text and never behind it |
| `--blue-text` | `#0069a6` | `#6cc2f3` | Links, and the current item in a navigation |
| `--blue-pale` | `#e4f1fa` | `#10293a` | Behind "available", a chosen option, a success message |
| `--blue-ink` | `#065a8c` | `#a9d9f5` | Text on `--blue-pale` |
| `--action` | `#0069a6` | `#57b6ec` | The filled button |
| `--action-hover` | `#00537f` | `#86cbf3` | The same, pointed at |
| `--on-action` | `#ffffff` | `#0b2230` | Text on either |
| `--orange` | `#fb6222` | `#ff7a42` | The brand mark, the rule under the current page, the edge of a notice |
| `--orange-pale` | `#feeee6` | `#361a0e` | Behind "late", "none left", a warning |
| `--orange-ink` | `#9a3a06` | `#ffb894` | Text on `--orange-pale` |
| `--red` | `#b42318` | `#ff8a7f` | Destroying something, signing out, an error |
| `--red-pale` | `#fdeceb` | `#3a1512` | Behind an error message |
| `--on-red` | `#ffffff` | `#2b0a07` | Text on `--red` |
| `--bg` | `#f7f7f9` | `#16161a` | The page |
| `--surface` | `#ffffff` | `#1e1e23` | Panels, lists, fields |
| `--sunken` | `#f1f1f4` | `#26262c` | Table headings, a row pointed at |
| `--line` | `#e3e3e8` | `#33333a` | Separating things |
| `--line-strong` | `#c9c9d2` | `#4a4a54` | Separating things that need it said louder |
| `--line-control` | `#85858f` | `#7b7b87` | The edge of anything you type in, tick or press |
| `--ink` | `#1b1b1f` | `#ececf0` | Text |
| `--ink-muted` | `#55555f` | `#b4b4bf` | Text that supports other text |
| `--ink-faint` | `#686873` | `#9c9ca8` | The least important text. Still text, so still readable |

**Blue is for what can be pressed. Orange is for what needs looking at.** Orange
is rare on purpose: it still registers when it appears. It is never behind white
text, where it is 3.1:1.

**`--blue` and `--action` are different blues** because white on `--blue` is
3.9:1, just under what a person needs. For the same reason the dark theme's
button is a light blue with dark text: white on a blue pale enough to stand out
from that background is 2.6:1.

**`--line` and `--line-control` are different greys** because they answer
different questions. A divider can be barely there. The edge of a text box is
the only thing that says there is a text box.

### Cloth

| Token | Value | | Token | Value |
|---|---|---|---|---|
| `--cloth-1` | `#7a2836` | | `--cloth-4` | `#7d5312` |
| `--cloth-2` | `#1f5240` | | `--cloth-5` | `#573661` |
| `--cloth-3` | `#23426b` | | `--cloth-6` | `#1c5763` |

Bookbinder's cloth, for titles with no cover image, with a label in `--paper`
(`#fbfaf6`, `#e6e2d8` in the dark) and `--paper-ink` (`#22201c`). The same in
both themes, because they are objects and not surfaces.

They are for books. A chart, a badge or a category does not get one, and **they
mean nothing**: the colour comes from the title's id, so it stays the same
everywhere, and does not stand for a subject. With forty subjects and six
colours it could not do so honestly.

### Themes

Light unless somebody asks for dark, and remembered in a cookie. The operating
system is deliberately not consulted: these are shared machines used in
daylight, and inheriting one person's laptop setting surprised the next.

`data-theme="dark"` is written on `<html>` by the server, so there is no flash
of the wrong one. `color-scheme` goes with it, which is what makes the browser's
own checkboxes, date picker and scrollbars match.

## Type

| Role | Face | Size | Weight |
|---|---|---|---|
| Page title | `--font-title` | 28 to 38px | 400 |
| Cloth cover | `--font-title` | scales with the cover | 400 |
| Section heading | `--font` | 19px | 700 |
| Label over a group | `--font` | 13px | 700 |
| Body, fields | `--font` | 16px | 400 |
| Rows, buttons | `--font` | 15px | 600 to 650 |
| Supporting text | `--font` | 13 to 14px | 400 |

**`--font-title` is [GFS Didot](https://fonts.google.com/specimen/GFS+Didot/about)**,
the Greek Font Society's revival of the type Firmin Didot cut in 1805 — the
letter almost every kind of Greek book was printed in until late in the
twentieth century. It is what an old book looks like here. It is for the name of
a page and the name of a book. It has one weight, so never put `<strong>` in a
title; size does that job.

**`--font` is whatever the device already uses.** It costs nothing to load, it
has proper Greek everywhere that matters, and beside Didot it stays out of the
way.

The font files are in `src/public/fonts/`, split so that a page fetches only
the alphabets it contains: 7 KB for Greek, 15 more for Latin and digits, 9 more
for the breathings of ancient Greek. `font-display: optional` means the page
never shifts while somebody is reading it. If the face is late it is used from
the next page on.

Fields are never smaller than 16px: below that, an iPhone zooms the page in
when one is touched.

## Space, shape and depth

| Token | Value | Between |
|---|---|---|
| `--s-1` | 4px | An icon and its word |
| `--s-2` | 8px | A label and its field |
| `--s-3` | 12px | Items in a row |
| `--s-4` | 16px | Fields in a form |
| `--s-5` | 24px | A form and its button; inside a panel |
| `--s-6` | 32px | Sections of a page |
| `--s-7` | 48px | A page and its end |

Stacked things are separated by a container (`.stack`, `.stack-lg`, `.panel`,
`form`) and not by each child, so a gap cannot be forgotten.

**Panels, lists and cards are square. Buttons, fields and badges get 4px**
(`--r-control`): just enough to say "this one can be pressed". That difference
is the only thing the corners are for, so do not round a panel.

**There are no shadows**, with one exception: a list of suggestions that really
does lie over the page (`--shadow-pop`). Borders do the rest.

## Layout

```
wide, from 64rem                          phone
┌──────────────────────────────────┐      ┌───────────────┐
│ mark  name   links          who  │      │ mark name who │
├──────────────────────────────────┤      ├───────────────┤
│ Title                            │      │ Title         │
│ [ search               ][ go ]   │      │ [ search ][⌕] │
│                                  │      │ ▸ Filters     │
│ ┌────────┐ ┌──────────────────┐  │      │ Notices       │
│ │filters │ │ notices          │  │      │ ┌────┐ ┌────┐ │
│ │        │ │ chips    grid|list│ │      │ │book│ │book│ │
│ │        │ │ ▉ ▉ ▉ ▉ ▉        │  │      │ └────┘ └────┘ │
│ └────────┘ └──────────────────┘  │      ├───┬───┬───┬───┤
└──────────────────────────────────┘      │   the four    │
                                          └───────────────┘
```

| Width | What changes |
|---|---|
| under 30rem | The word beside the search icon goes |
| under 40rem | What a row ends with drops under its text |
| under 48rem | Tables become cards; the catalogue's links move to the bottom bar |
| under 64rem | Filters fold; the staff area's links move to the bottom bar |

Everything is aligned to the left edge. A page nobody has signed in to yet
(sign-in, setup) is the only thing that is centred. Running text stops at
`--prose` (38rem) and forms at `.form-column` (46rem), however wide the screen.

## Components

| Class | What it is | Partial, in `src/views/next/partials/` |
|---|---|---|
| `.btn` | One per page is filled: the thing the page is for. `--ghost` for the rest, `--quiet` for leaving, `--danger` for destroying | |
| `.segmented` | Two to four states of the same list, exactly one of them on | `results.ejs` |
| `.pill` | A state, in words. Plain, `--warn` or `--quiet`. Never pressable | `availability.ejs` |
| `.chip` | A thing in a set that can be taken out of it | `active-filters.ejs` |
| `.tile`, `.list__item` | A title in the grid, a row in a list. Pressable all over, through one link | `book-tile.ejs`, `book-row.ejs` |
| `.list__end` | What a row ends with. Always wrap it, or it will crush the title on a phone | |
| `.cloth` | A title with no cover image | `cover.ejs` |
| `.table--cards` | A table that turns into cards. Needs `role`s and a `data-label` on each cell | |
| `.panel` | One form, or one answer | |
| `.flash` | Something that just happened | `flash.ejs` |
| `.state` | Nothing to show, and what to do about it | |
| `.figures` | A line of numbers, each a link to the list behind it | |

`npm run review` opens a throwaway library with every one of these on show.

## Motion

Motion says what changed. It is not a greeting.

- The rule under a navigation link grows when pointed at (160ms).
- Results fade while new ones are on their way, but only past 180ms.
- The cover you press becomes the cover on the title's own page (240ms). It is
  the one flourish. Nothing else crosses a page, because a fade on every click
  is charming twice and then it is a delay.

All of it stops under `prefers-reduced-motion`, and nothing is lost by that.

## Accessibility

The bar is WCAG 2.2 AA, for every page, in both themes, on a phone and on a
desk. `npm run test:browser` holds it there with axe.

| | At least | Checked by |
|---|---|---|
| Text on its background | 4.5:1 | `test/theme.test.js`, from the tokens |
| The edge of a control, the focus ring | 3:1 | `test/theme.test.js`, from the tokens |
| A target for a finger | 24px, 44px for a main action on a phone | axe |
| Names, roles, labels, headings | | axe, `test/accessibility.test.js` |
| No page scrolls sideways at 390px | | `test/browser/` |
| Focus survives results being replaced | | `test/browser/` |

**Never by colour alone.** A late loan is orange *and* says how many days. An
error is red *and* has an icon *and* says what is wrong, beside the field it is
about.

**A field's hint and error are tied to it** with `fieldState()`:

```ejs
<label class="field__label" for="field-isbn">ISBN</label>
<span class="field__hint" id="field-isbn-hint">With or without dashes.</span>
<input id="field-isbn" name="isbn"
       <%- fieldState('field-isbn', { error: errors.isbn, hint: true }) %>>
<%- include('../partials/field-error', { id: 'field-isbn', code: errors.isbn, t: t, hasT: hasT }) %>
```

**A button repeated on every row says which row it means**, in an `aria-label`
that starts with the word on the button: *Επιστροφή: Ιλιάδα, Οδυσσέας Μαρής*.

### Checked by hand

What a machine cannot judge. Worth ten minutes after a change to a layout:

- Work through the page with Tab alone. Is it always clear where you are?
- Zoom to 200%. Does anything overlap or disappear?
- Listen to one page with NVDA or VoiceOver, in Greek.
- Turn on Windows high contrast. Can you still tell what is chosen?

## Words

Interface text is in `src/lib/i18n.js`, Greek and English side by side.
`test/i18n.test.js` fails if one has something the other does not.

- Say what a button does: *Αποθήκευση*, not *Υποβολή*. The same action keeps
  the same name wherever it appears.
- Say what is wrong and how to fix it. Do not apologise.
- An empty page says what to do next.
- Anything counted needs `one` and `other`: *1 βιβλίο*, *2 βιβλία*.

## Adding to it

**A colour.** First see whether a token already means what you mean. If not, add
it to both themes in section 1 and to the table above. If anything will be read
on it, add the pair to `PAIRS` in `test/theme.test.js`.

**A component.** Build it from tokens, give it a section in `next.css`, check it
at 390px and in the dark, and add a row to the table above. If more than one
page will use it, make it a partial.

**A style on one element.** You cannot: the site's security policy blocks
`style="…"` and inline scripts, and the element would silently render unstyled.
Use a class.

**The first interface** (`app.css`, `src/views/` outside `next/`) is kept working
and is not being developed. Nothing in this file applies to it.
