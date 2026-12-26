// Progressive enhancement only.
//
// Everything on this site works with scripting disabled: forms are plain GET
// or POST, filters are server-rendered, and confirmations fall back to a
// dedicated confirmation page. This file makes a few interactions quicker.
//
// Loaded as an external file because the Content-Security-Policy allows no
// inline script.
'use strict';

/** Where the filters stop standing beside the books and fold; as in next.css. */
const FOLDS = window.matchMedia('(max-width: 63.999rem)');

/** Auto-submit a filter or sort form when a control changes. */
function enableAutoSubmit() {
  for (const form of document.querySelectorAll('form[data-autosubmit]')) {
    // With scripting available the explicit Apply button is redundant.
    for (const button of form.querySelectorAll('[data-autosubmit-hide]')) {
      button.hidden = true;
    }

    for (const control of form.querySelectorAll('select, input[type="checkbox"]')) {
      control.addEventListener('change', () => {
        // Changing a filter returns to the first page of results; keeping the
        // old page number would often land on an empty page.
        const page = form.querySelector('input[name="page"]');
        if (page) page.remove();
        form.submit();
      });
    }
  }
}

/**
 * Ask before a destructive action. The server re-checks and also offers a
 * confirmation page, so declining here is purely a convenience.
 */
function enableConfirmations() {
  for (const form of document.querySelectorAll('form[data-confirm]')) {
    form.addEventListener('submit', (event) => {
      if (!window.confirm(form.dataset.confirm)) {
        event.preventDefault();
      }
    });
  }
}

/**
 * Ignore the second press of a button that has already been pressed. The
 * server would refuse a second loan of the same copy, but the librarian would
 * be shown the refusal and not the success.
 */
function preventDoubleSubmit() {
  // On the document, so it runs after a form's own confirmation has had its
  // chance to cancel.
  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (event.defaultPrevented || form.method !== 'post') return;
    if (form.dataset.sent) event.preventDefault();
    form.dataset.sent = 'yes';
  });
  // A page brought back by the Back button is live again.
  window.addEventListener('pageshow', () => {
    for (const form of document.querySelectorAll('form[data-sent]')) delete form.dataset.sent;
  });
}

/** After a refusal, start at the first thing to put right. */
function focusFirstError() {
  document.querySelector('[aria-invalid="true"]')?.focus();
}

/**
 * Let the cover that was pressed become the cover on the title's own page.
 *
 * The stylesheet asks for the transition and names the large cover; this names
 * the small one, at the moment it is pressed. Every other navigation opts out,
 * so nothing else on the site fades. A browser without view transitions never
 * fires the event and simply loads the page.
 */
function enableCoverTransition() {
  let pressed = null;

  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('.tile__title');
    const cover = link?.closest('.tile')?.querySelector('.tile__cover');
    if (!cover) return;
    // A related title is pressed on a page that has a large cover already, and
    // a name can only be held by one element.
    const large = document.querySelector('.cover--large');
    if (large) large.style.viewTransitionName = 'none';
    pressed = cover;
    pressed.style.viewTransitionName = 'cover';
  });

  window.addEventListener('pageswap', (event) => {
    if (!pressed) event.viewTransition?.skipTransition();
  });

  window.addEventListener('pageshow', () => {
    if (!pressed) return;
    pressed.style.viewTransitionName = '';
    pressed = null;
    const large = document.querySelector('.cover--large');
    if (large) large.style.viewTransitionName = '';
  });
}

/** Give the search box focus on the home page, where searching is the point. */
function focusHomeSearch() {
  const input = document.querySelector('[data-autofocus]');
  if (input && !input.value) input.focus();
}

/** Add an author input row on the book form, mirroring the first one. */
function enableRepeatableFields() {
  for (const container of document.querySelectorAll('[data-repeatable]')) {
    const addButton = container.querySelector('[data-repeatable-add]');
    const list = container.querySelector('[data-repeatable-list]');
    if (!addButton || !list) continue;

    addButton.hidden = false;
    addButton.addEventListener('click', () => {
      const rows = list.querySelectorAll('[data-repeatable-row]');
      const last = rows[rows.length - 1];
      if (!last) return;

      const clone = last.cloneNode(true);

      // A row that has already been upgraded brings the combobox markup with
      // it — the listbox, the live region, the ARIA wiring — but no
      // listeners, and a second element with the same id. Undo all of it and
      // upgrade the clone properly once it is in the document.
      for (const wrapper of clone.querySelectorAll('.suggest')) {
        const field = wrapper.querySelector('input');
        if (!field) continue;
        for (const attribute of [
          'role', 'aria-autocomplete', 'aria-expanded', 'aria-controls', 'aria-activedescendant',
        ]) {
          field.removeAttribute(attribute);
        }
        wrapper.replaceWith(field);
      }

      for (const input of clone.querySelectorAll('input')) {
        input.value = '';
        input.removeAttribute('id');
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
      }
      for (const label of clone.querySelectorAll('label')) label.remove();
      for (const error of clone.querySelectorAll('.field__error')) error.remove();

      list.append(clone);
      for (const field of clone.querySelectorAll('[data-suggest]')) upgradeSuggestField(field);
      clone.querySelector('input')?.focus();
    });
  }
}


/** Someone who asked for less movement is taken there, not scrolled there. */
const scrollBehaviour = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

/**
 * Update the results in place instead of loading a new page.
 *
 * Everything that changes what the results are — typing, applying filters,
 * switching between grid and list, paging — is the same operation: ask the
 * server for a URL and show the part that changed. Done as navigations, each
 * of those threw away the scroll position and put you back at the top, which
 * is a strange thing to happen when you tick a box halfway down the page.
 *
 * The page being fetched is exactly the page the link or form would have
 * loaded, so there is no second renderer to keep in step, and with scripting
 * off every one of them still works as a plain link or form. If anything goes
 * wrong with the fetch, that is also the fallback: go there properly.
 */
function enableLiveResults() {
  const target = document.querySelector('[data-live-results]');
  if (!target) return;

  let pending;
  let timer;
  // What is on screen, to tell a real step through history from the address
  // bar merely gaining a #fragment.
  let shown = window.location.pathname + window.location.search;
  // Whether the last change came from the keyboard; see `remember` below.
  let typing = false;

  // Said out loud when the results change. It has to be an element that was
  // already here: a live region that arrives along with its text is not
  // announced, and everything inside the results is replaced each time.
  const status = document.createElement('p');
  status.className = 'visually-hidden';
  status.setAttribute('role', 'status');
  target.before(status);
  target.tabIndex = -1;
  target.style.outline = 'none';

  /**
   * @param {string} url
   * @param {object} [options]
   * @param {'push' | 'replace' | null} [options.remember] What this does to
   *   the Back button. A step through history must not add to it: it did once,
   *   and Back then returned to the same page however often it was pressed.
   */
  const show = async (url, { remember = 'push' } = {}) => {
    // One request in flight: typing quickly otherwise lands results in
    // whatever order the server answers, which is not the order asked for.
    pending?.abort();
    const controller = new AbortController();
    pending = controller;
    target.setAttribute('aria-busy', 'true');

    try {
      const response = await fetch(url, { signal: controller.signal });
      const fresh = new DOMParser().parseFromString(await response.text(), 'text/html');
      const results = fresh.querySelector('[data-live-results]');
      // Signed out meanwhile, over the limit, or an error page: whatever it
      // is, it deserves to be seen rather than swallowed.
      if (!response.ok || !results) {
        window.location.assign(url);
        return;
      }

      const before = window.scrollY;
      const focused = target.contains(document.activeElement) ? document.activeElement : null;

      target.replaceChildren(...results.childNodes);
      // The few things outside the results that describe them: the heading,
      // how many filters are on, the way to clear them.
      for (const part of document.querySelectorAll('[data-live-part]')) {
        const replacement = fresh.querySelector(`[data-live-part="${part.dataset.livePart}"]`);
        if (replacement) part.replaceChildren(...replacement.childNodes);
      }
      document.title = fresh.title;
      window.scrollTo({ top: before });

      // The link that was pressed is gone with the old results. Its successor
      // gets the focus, or the results themselves: otherwise the keyboard is
      // sent back to the top of the page.
      if (focused) {
        const name = focused.textContent.trim();
        const successor = [...target.querySelectorAll('a')].find((a) => a.textContent.trim() === name);
        (successor ?? target).focus({ preventScroll: true });
      }

      status.textContent = target.querySelector('[data-live-count]')?.textContent.trim() ?? '';

      const address = new URL(url, window.location.href);
      if (remember === 'push') window.history.pushState({}, '', address);
      if (remember === 'replace') window.history.replaceState({}, '', address);
      shown = address.pathname + address.search;
      // A box being typed in is left alone — it is ahead of the results, not
      // behind them — except when the change came from the Back button.
      syncForms(address.searchParams, { skip: remember && document.activeElement });
    } catch (error) {
      if (error.name === 'AbortError') return;
      window.location.assign(url);
    } finally {
      // Only if this is still the latest request: an aborted one finishing
      // must not clear the state of the one that replaced it.
      if (pending === controller) target.setAttribute('aria-busy', 'false');
    }
  };

  const search = document.querySelector('form[data-live-search]');
  const input = search?.querySelector('input[type="search"]');
  const forms = [...document.querySelectorAll('form[data-live-search], form[data-live-form]')];

  /**
   * Make the boxes say what the results show.
   *
   * After Back, or after a filter is taken off with its own link, the ticks
   * in the panel belong to a question nobody is asking any more — and the
   * next press of Apply would have asked it again.
   */
  const syncForms = (params, { skip } = {}) => {
    for (const form of forms) {
      for (const control of form.elements) {
        if (!control.name) continue;
        if (control.type === 'checkbox') {
          control.checked = params.getAll(control.name).includes(control.value);
        } else if (control.tagName === 'SELECT') {
          control.value = params.get(control.name) ?? '';
          if (control.selectedIndex === -1) control.selectedIndex = 0;
        } else if (control.type === 'search' && control !== skip) {
          control.value = params.get(control.name) ?? '';
        }
      }
    }
  };

  /**
   * The URL for what is currently asked for.
   *
   * Built from every form at once, because the search box and the filter
   * panel are separate forms describing one question. Taken from either alone,
   * filtering would drop what was typed and typing would drop the filters —
   * and the filter panel's copy of the search term is whatever the server
   * rendered, which is stale the moment someone types.
   */
  const currentUrl = () => {
    const params = new URLSearchParams();
    for (const form of forms) {
      for (const [key, value] of new FormData(form)) {
        // Page: a changed filter returns to the first one, since keeping the
        // old number often lands on a page that no longer exists.
        if (key === 'q' || key === 'page' || value === '') continue;
        // The order the books come in anyway is not worth a place in an
        // address somebody may copy.
        if (key === 'sort' && value === form.elements.sort.options[0].value) continue;
        params.append(key, value);
      }
    }
    const typed = input?.value.trim();
    if (typed) params.set('q', typed);

    const query = params.toString();
    return query ? `${forms[0].action}?${query}` : forms[0].action;
  };

  if (input) {
    input.addEventListener('input', () => {
      window.clearTimeout(timer);
      // Long enough that a word typed at speed is one request, short enough
      // to feel like it is keeping up.
      timer = window.setTimeout(() => {
        // One step in history for the whole of a search, not one per pause
        // for thought: Back should leave the search, not replay it.
        show(currentUrl(), { remember: typing ? 'replace' : 'push' });
        typing = true;
      }, 250);
    });
  }

  // Applying filters, and submitting the search with the button or Enter.
  for (const form of forms) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      window.clearTimeout(timer);
      const url = currentUrl();
      show(url, { remember: typing ? 'replace' : 'push' });
      typing = false;

      // Folded over the page on a small screen, the panel would hide the very
      // thing it was asked for.
      const fold = form.querySelector('[data-filters]');
      if (fold && fold.scrollHeight > window.innerHeight / 2 && FOLDS.matches) {
        fold.open = false;
        target.scrollIntoView({ block: 'start', behavior: scrollBehaviour() });
      }
    });
  }

  // Switching view, sorting, paging. Delegated, because these links are
  // inside the region and are replaced every time it updates.
  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[data-live-link]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;

    event.preventDefault();
    window.clearTimeout(timer);
    typing = false;
    // Paging is the one case where staying put is wrong: the new page starts
    // above where you are standing, so bring its top into view.
    const paging = link.hasAttribute('data-live-page');
    show(link.href);
    if (paging) target.scrollIntoView({ block: 'start', behavior: scrollBehaviour() });
  });

  // The back button should undo a filter, not leave the page lying about
  // what it is showing.
  window.addEventListener('popstate', () => {
    if (window.location.pathname + window.location.search === shown) return;
    window.clearTimeout(timer);
    typing = false;
    show(window.location.href, { remember: null });
  });
}

/**
 * Fold text the way the catalogue search does.
 *
 * Pasted verbatim from BROWSER_FOLD_SOURCE in src/lib/normalize.js, which is
 * the authority. This file is served to the browser as written -- no bundler,
 * no build step -- so it cannot import that module. test/normalize.test.js
 * runs both against the same Greek samples and test/suggestions.test.js checks
 * this copy still matches, so the two cannot drift apart unnoticed.
 */
function foldGreek(value) {
  if (value === null || value === undefined) return '';
    return String(value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replaceAll('\u03c2', '\u03c3')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
}

/**
 * Suggest as you type, matching Greek the way the catalogue search does.
 *
 * A native <datalist> is matched by the browser against the literal accented
 * text, so "καζαντζακη" never reaches "Νίκος Καζαντζάκης" and the browser
 * will not be talked out of it. This replaces the list with one we filter
 * ourselves, on the folded form the server stamped onto each option.
 *
 * The datalist stays in the markup and stays wired to the field: with no
 * scripting none of this runs and the librarian still gets suggestions, just
 * accent-sensitive ones.
 */
function enableSuggestions() {
  for (const input of document.querySelectorAll('[data-suggest]')) {
    upgradeSuggestField(input);
  }
}

/**
 * Turn one field into a combobox over its datalist.
 *
 * Separate from the loop so a row added by the Add author button can be
 * upgraded too — cloning a row copies the markup this builds but none of its
 * listeners, which left the new field looking like a combobox and behaving
 * like nothing at all.
 */
let suggestCount = 0;

function upgradeSuggestField(input) {
  {
    // The list id survives in a data attribute: the `list` attribute itself
    // is removed below, and a cloned row needs to find its options again.
    const listId = input.getAttribute('list') || input.dataset.suggestList || '';
    const source = document.getElementById(listId);
    if (!source) return;
    input.dataset.suggestList = listId;

    const entries = [...source.options].map((option) => ({
      value: option.value,
      fold: option.dataset.fold || '',
      extra: option.dataset.extra || '',
    }));
    if (entries.length === 0) return;

    // Only now that the replacement is certain: without this the browser's
    // own datalist popup opens on top of ours — two dropdowns, different
    // keyboard behaviour, and the native one matching only text spelled
    // exactly. A field we bailed out on above keeps it and still suggests.
    input.removeAttribute('list');

    // The field the chosen option also fills in -- a reader's class.
    const fills = input.dataset.suggestFills
      ? document.getElementById(input.dataset.suggestFills)
      : null;

    const wrap = document.createElement('div');
    wrap.className = 'suggest';
    input.parentNode.insertBefore(wrap, input);
    wrap.append(input);

    const list = document.createElement('ul');
    list.className = 'suggest__list';
    suggestCount += 1;
    list.id = `suggest-list-${suggestCount}`;
    list.setAttribute('role', 'listbox');
    list.hidden = true;
    wrap.append(list);

    const status = document.createElement('p');
    status.className = 'visually-hidden';
    status.setAttribute('aria-live', 'polite');
    wrap.append(status);

    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-controls', list.id);
    input.setAttribute('autocomplete', 'off');

    let matches = [];
    let active = -1;

    const close = () => {
      list.hidden = true;
      list.replaceChildren();
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      matches = [];
      active = -1;
    };

    const highlight = () => {
      [...list.children].forEach((row, index) => {
        const on = index === active;
        row.classList.toggle('is-active', on);
        row.setAttribute('aria-selected', on ? 'true' : 'false');
        if (on) {
          input.setAttribute('aria-activedescendant', row.id);
          row.scrollIntoView({ block: 'nearest' });
        }
      });
    };

    const choose = (entry) => {
      input.value = entry.value;
      // Never over something typed by hand: dataset.filled marks a value this
      // put there, so only its own guesses get replaced.
      if (fills && entry.extra && (!fills.value || fills.dataset.filled === 'yes')) {
        fills.value = entry.extra;
        fills.dataset.filled = 'yes';
      }
      close();
    };

    const open = () => {
      const typed = foldGreek(input.value);
      if (!typed) {
        close();
        return;
      }

      // Substring rather than prefix, so a surname finds a full name.
      matches = entries.filter((entry) => entry.fold.includes(typed)).slice(0, 50);
      // Said out loud for a screen reader, which cannot see the list appear.
      // One match or several is a different sentence in Greek, and only this
      // side knows which, so the server sent both forms.
      const template = matches.length === 1
        ? source.dataset.suggestCountOne
        : source.dataset.suggestCountOther;
      status.textContent = matches.length === 0
        ? (source.dataset.suggestNone || '')
        : (template || '{n}').replace('{n}', String(matches.length));

      if (matches.length === 0) {
        close();
        return;
      }

      list.replaceChildren(...matches.map((entry, index) => {
        const row = document.createElement('li');
        row.className = 'suggest__option';
        row.id = `${list.id}-${index}`;
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', 'false');
        row.textContent = entry.extra ? `${entry.value} — ${entry.extra}` : entry.value;
        row.addEventListener('mousedown', (event) => {
          // mousedown, not click: blur would close the list first.
          event.preventDefault();
          choose(entry);
        });
        return row;
      }));

      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      active = -1;
      highlight();
    };

    input.addEventListener('input', open);
    input.addEventListener('focus', open);
    input.addEventListener('blur', () => { window.setTimeout(close, 120); });

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        close();
        return;
      }
      if (event.key === 'Enter' && active >= 0 && matches[active]) {
        // Without this the form submits on the keystroke that was meant to
        // pick a name.
        event.preventDefault();
        choose(matches[active]);
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      if (list.hidden) {
        open();
        if (list.hidden) return;
      }
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      active = (active + step + matches.length) % matches.length;
      highlight();
    });

    if (fills) {
      fills.addEventListener('input', () => { delete fills.dataset.filled; });
    }
  }
}

/**
 * Frame a cover before it is uploaded.
 *
 * The browser decides *what* rectangle to keep; the server does the keeping.
 * Four hidden fields carry the rectangle in source pixels alongside the
 * original file, so the image is still decoded and re-encoded in exactly one
 * place — which is what strips EXIF and guarantees the bytes served are never
 * the bytes uploaded. Exporting the canvas would have moved that boundary into
 * the browser for no gain.
 *
 * With no scripting none of this runs, no coordinates are sent, and the whole
 * image uploads exactly as it did before.
 */
function enableCoverCropper() {
  for (const root of document.querySelectorAll('[data-cropper]')) {
    const file = root.querySelector('[data-cropper-file]');
    const stage = root.querySelector('[data-cropper-stage]');
    const canvas = root.querySelector('[data-cropper-canvas]');
    const zoomInput = root.querySelector('[data-cropper-zoom]');
    const fields = {
      x: root.querySelector('[data-cropper-x]'),
      y: root.querySelector('[data-cropper-y]'),
      w: root.querySelector('[data-cropper-w]'),
      h: root.querySelector('[data-cropper-h]'),
    };
    if (!file || !stage || !canvas || !zoomInput) continue;
    if (!Object.values(fields).every(Boolean)) continue;

    /*
      The frame's shape comes from the markup, because two places crop an
      image and they want different shapes: a book cover is taller than it is
      wide (2:3, matching the stored display size), and the library's icon is
      square. Defaulting to the cover's shape keeps the book form's markup as
      it was.
    */
    const frameW = Number(root.dataset.cropperWidth) || 240;
    const frameH = Number(root.dataset.cropperHeight) || 360;
    const context = canvas.getContext('2d');
    const ratio = window.devicePixelRatio || 1;
    canvas.width = frameW * ratio;
    canvas.height = frameH * ratio;
    // The backing store is scaled for the display; the element itself has to
    // be told its size in CSS pixels, or the browser lays it out at the
    // buffer's dimensions and the frame comes out twice as big on a retina
    // screen. Setting it here rather than in the stylesheet is what lets the
    // same control carry two shapes.
    canvas.style.width = `${frameW}px`;
    canvas.style.height = `${frameH}px`;
    context.scale(ratio, ratio);

    let image = null;
    let zoom = 1;
    let ox = 0;
    let oy = 0;

    // How many canvas pixels one source pixel occupies. Starts at whatever
    // makes the image just cover the frame, so there is never a blank edge.
    const scale = () => Math.max(frameW / image.width, frameH / image.height) * zoom;

    const clamp = () => {
      const k = scale();
      ox = Math.min(0, Math.max(frameW - image.width * k, ox));
      oy = Math.min(0, Math.max(frameH - image.height * k, oy));
    };

    const publish = () => {
      const k = scale();
      fields.x.value = String(Math.max(0, Math.round(-ox / k)));
      fields.y.value = String(Math.max(0, Math.round(-oy / k)));
      fields.w.value = String(Math.round(frameW / k));
      fields.h.value = String(Math.round(frameH / k));
    };

    const draw = () => {
      if (!image) return;
      clamp();
      const k = scale();
      context.clearRect(0, 0, frameW, frameH);
      context.drawImage(image, ox, oy, image.width * k, image.height * k);
      publish();
    };

    // What the icon looks like now. It is the preview until a file is
    // chosen, at which point the frame below becomes the preview and leaving
    // both on screen would show two versions of the same thing.
    const current = root.querySelector('[data-cropper-current]');

    const clear = () => {
      image = null;
      stage.hidden = true;
      if (current) current.hidden = false;
      canvas.removeAttribute('tabindex');
      for (const field of Object.values(fields)) field.value = '';
    };

    file.addEventListener('change', () => {
      const chosen = file.files && file.files[0];
      if (!chosen) {
        clear();
        return;
      }

      // A data: URL, not createObjectURL — the policy allows "img-src 'self'
      // data:" and has no blob:, so an object URL would simply not load.
      const reader = new FileReader();
      reader.addEventListener('load', () => {
        const loaded = new Image();
        loaded.addEventListener('load', () => {
          image = loaded;
          zoom = 1;
          zoomInput.value = '1';
          // Centre it, then let clamp() pull it back if it would show an edge.
          const k = Math.max(frameW / image.width, frameH / image.height);
          ox = (frameW - image.width * k) / 2;
          oy = (frameH - image.height * k) / 2;
          stage.hidden = false;
          if (current) current.hidden = true;
          // Focusable only once there is something to frame.
          canvas.setAttribute('tabindex', '0');
          draw();
        });
        loaded.addEventListener('error', clear);
        loaded.src = reader.result;
      });
      reader.addEventListener('error', clear);
      reader.readAsDataURL(chosen);
    });

    zoomInput.addEventListener('input', () => {
      if (!image) return;
      // Zoom about the middle of the frame, so the part being looked at is
      // the part that stays put.
      const before = scale();
      const cx = (frameW / 2 - ox) / before;
      const cy = (frameH / 2 - oy) / before;
      zoom = Number(zoomInput.value) || 1;
      const after = scale();
      ox = frameW / 2 - cx * after;
      oy = frameH / 2 - cy * after;
      draw();
    });

    let dragging = null;
    canvas.addEventListener('pointerdown', (event) => {
      if (!image) return;
      dragging = { x: event.clientX - ox, y: event.clientY - oy };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      ox = event.clientX - dragging.x;
      oy = event.clientY - dragging.y;
      draw();
    });
    for (const end of ['pointerup', 'pointercancel']) {
      canvas.addEventListener(end, () => { dragging = null; });
    }

    // Framing without a pointer.
    canvas.addEventListener('keydown', (event) => {
      if (!image) return;
      const step = event.shiftKey ? 20 : 5;
      const moves = {
        ArrowLeft: [step, 0], ArrowRight: [-step, 0],
        ArrowUp: [0, step], ArrowDown: [0, -step],
      };
      const move = moves[event.key];
      if (!move) return;
      event.preventDefault();
      ox += move[0];
      oy += move[1];
      draw();
    });
  }
}

/**
 * Let someone see the password they are typing.
 *
 * Mistyping something you cannot see is the commonest reason a sign-in
 * fails, and here it costs a lockout after five tries. On the account forms
 * it is worse: the password has to be typed twice and matched, by somebody
 * who will not be the one using it.
 *
 * The control ships hidden and is un-hidden here, because with no scripting
 * there is nothing to toggle and a button that does nothing is worse than no
 * button. The field goes back to type="password" on submit, so a revealed
 * password is never what the browser offers to remember.
 */
function enablePasswordReveal() {
  for (const input of document.querySelectorAll('input[data-reveal]')) {
    const toggle = input.parentNode?.querySelector('[data-reveal-toggle]');
    if (!toggle) continue;

    const wrap = document.createElement('div');
    wrap.className = 'reveal';
    input.parentNode.insertBefore(wrap, input);
    wrap.append(input, toggle);
    toggle.hidden = false;

    const showIcon = toggle.querySelector('[data-reveal-icon-show]');
    const hideIcon = toggle.querySelector('[data-reveal-icon-hide]');

    const setShown = (shown) => {
      input.type = shown ? 'text' : 'password';
      toggle.setAttribute('aria-pressed', shown ? 'true' : 'false');
      toggle.setAttribute(
        'aria-label',
        shown ? toggle.dataset.labelHide : toggle.dataset.labelShow,
      );
      if (showIcon) showIcon.hidden = shown;
      if (hideIcon) hideIcon.hidden = !shown;
    };

    setShown(false);
    toggle.addEventListener('click', () => setShown(input.type === 'password'));

    // Never submit with the password on screen: the field would be a text
    // input, which some browsers treat differently when offering to save it.
    input.form?.addEventListener('submit', () => setShown(false));
  }
}

/**
 * Fold the filters away on a narrow screen.
 *
 * They are served open, because with no script there is nothing to reopen
 * them with. Where there is one, a phone gets them closed: measured at
 * 390px the first book sat 1270 pixels down the page, which is a screen and
 * a half of controls before any of the thing you came for.
 *
 * Closed even with filters on: the ones in force are listed above the results,
 * each with its own way off, so nothing is hidden by folding the rest.
 */
function enableFilterCollapse() {
  for (const filters of document.querySelectorAll('[data-filters]')) {
    // Once a reader opens the fold themselves, a later resize must not shut
    // it again. Setting .open fires toggle too, and asynchronously, so those
    // are marked as ours or every automatic change would read as a choice.
    let touched = false;
    let ours = false;
    filters.addEventListener('toggle', () => {
      if (ours) ours = false;
      else touched = true;
    });

    const apply = () => {
      if (touched) return;
      const wanted = !FOLDS.matches;
      if (filters.open === wanted) return;
      ours = true;
      filters.open = wanted;
    };

    apply();
    FOLDS.addEventListener('change', apply);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  enableAutoSubmit();
  enableConfirmations();
  focusHomeSearch();
  enableRepeatableFields();
  enableLiveResults();
  enableSuggestions();
  enableCoverCropper();
  enablePasswordReveal();
  enableFilterCollapse();
  preventDoubleSubmit();
  enableCoverTransition();
  focusFirstError();
});
