// Turning stored values into something a person reads.
//
// Every page template gets these through the shared locals in src/app.js, so
// a date or a set of initials looks the same wherever it turns up.

// en-GB rather than en: this is a European school whichever language the
// interface is in, and 03/04 should not mean two different days.
const LOCALES = { el: 'el-GR', en: 'en-GB' };

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A stored timestamp as a day: 26/12/2026.
 *
 * In UTC, because that is what the due date was written in. Converting to
 * local time here would move a loan due "until the end of the 15th" onto the
 * 16th.
 *
 * @param {string | null | undefined} iso
 * @param {'el' | 'en'} lang
 * @returns {string} empty when there is no usable date
 */
export function formatDate(iso, lang) {
  const date = new Date(iso ?? Number.NaN);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(LOCALES[lang] ?? LOCALES.el, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/**
 * How many days ago something fell due. 0 on the day itself and before it.
 * @param {string} iso
 * @param {Date} [today]
 */
export function daysLate(iso, today = new Date()) {
  const day = (value) => Math.floor(new Date(value).getTime() / DAY_MS);
  const days = day(today) - day(iso);
  return Number.isFinite(days) ? Math.max(0, days) : 0;
}

/**
 * The name of a language, from the code it was catalogued with.
 *
 * The field is free text, so a librarian may equally have typed "Γαλλικά" —
 * anything that is not a two or three letter code is already a name and is
 * returned as it is.
 */
export function languageName(value, lang) {
  const code = String(value ?? '').trim();
  if (!/^[a-z]{2,3}$/i.test(code)) return code;
  try {
    const name = new Intl.DisplayNames([LOCALES[lang] ?? LOCALES.el], { type: 'language' }).of(
      code.toLowerCase(),
    );
    // Both languages write these mid-sentence; here it stands alone.
    return name.charAt(0).toLocaleUpperCase(LOCALES[lang]) + name.slice(1);
  } catch {
    return code;
  }
}

/**
 * Up to two initials for the square beside a name. Without their accents: a
 * capital that stands alone does not carry one in Greek.
 */
export function initials(name) {
  return String(name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => firstLetter(part))
    .join('');
}

/** The first letter of a word as an unaccented capital, or '#' if it has none. */
export function firstLetter(word) {
  const letter = String(word ?? '')
    .normalize('NFD')
    .match(/\p{L}|\p{N}/u)?.[0];
  return letter ? letter.toLocaleUpperCase('el-GR') : '#';
}

/** How many colours of cloth there are; see .cloth in next.css. */
export const CLOTH_COLOURS = 6;

/**
 * Which cloth a title without a cover image is bound in. Fixed by its id, so
 * a book is the same colour on every page and every visit.
 */
export function clothFor(id) {
  return (Math.abs(Math.trunc(Number(id) || 0)) % CLOTH_COLOURS) + 1;
}

/**
 * The attributes that tie a field to its hint and its error, so a screen
 * reader says both when it arrives at the box rather than leaving them as
 * loose text somewhere above and below it.
 *
 * Returned as markup for the unescaped output tag. Ids come from the
 * templates and never from a request.
 *
 * @param {string} id The field's own id.
 * @param {{ error?: unknown, hint?: boolean }} [state]
 */
export function fieldState(id, { error, hint = false } = {}) {
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean);
  return [
    error ? 'aria-invalid="true"' : '',
    described.length > 0 ? `aria-describedby="${described.join(' ')}"` : '',
  ]
    .filter(Boolean)
    .join(' ');
}
