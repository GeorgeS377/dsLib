// The palette, checked as arithmetic.
//
// Contrast is a property of two colours, so it can be worked out from the
// tokens without drawing anything. That makes this the cheapest place to find
// out that a colour is unreadable: in `npm test`, on the line that names it,
// rather than in a browser on whichever page happens to use it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';

const css = fs.readFileSync(new URL('../src/public/css/next.css', import.meta.url), 'utf8');
const theme = fs.readFileSync(new URL('../THEME.md', import.meta.url), 'utf8');

/** The hex tokens declared in one block of section 1. */
function tokensIn(selector) {
  const start = css.indexOf(`\n${selector} {`);
  assert.notEqual(start, -1, `${selector} is not in next.css`);
  const block = css.slice(start, css.indexOf('\n}', start));
  return Object.fromEntries(
    [...block.matchAll(/^\s*--([\w-]+):\s*(#[0-9a-f]{6});/gm)].map(([, name, value]) => [name, value]),
  );
}

const light = tokensIn(':root');
// What the dark theme does not mention, it inherits.
const dark = { ...light, ...tokensIn(':root[data-theme="dark"]') };

/** WCAG relative luminance. */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

const SURFACES = ['bg', 'surface', 'sunken'];
const TEXT = 4.5;
const EDGE = 3;

// [foreground, what it is drawn on, the least it may be]
const PAIRS = [
  ...['ink', 'ink-muted', 'ink-faint', 'blue-text', 'red'].flatMap((ink) =>
    SURFACES.map((surface) => [ink, surface, TEXT])),
  ['blue-ink', 'blue-pale', TEXT],
  ['orange-ink', 'orange-pale', TEXT],
  ['red', 'red-pale', TEXT],
  ['on-action', 'action', TEXT],
  ['on-action', 'action-hover', TEXT],
  ['on-red', 'red', TEXT],
  ['paper-ink', 'paper', TEXT],
  // In a list of suggestions, in a figure, on a title's page.
  ['blue-ink', 'surface', TEXT],
  ['orange-ink', 'surface', TEXT],
  ...['line-control', 'blue'].flatMap((edge) => SURFACES.map((surface) => [edge, surface, EDGE])),
  ['action', 'bg', EDGE],
  ['orange', 'surface', EDGE],
  ...[1, 2, 3, 4, 5, 6].map((n) => ['paper', `cloth-${n}`, EDGE]),
];

describe('the palette', () => {
  for (const [name, tokens] of [['light', light], ['dark', dark]]) {
    it(`is readable in the ${name} theme`, () => {
      const failures = PAIRS.map(([on, under, least]) => {
        assert.ok(tokens[on], `there is no --${on}`);
        assert.ok(tokens[under], `there is no --${under}`);
        return { on, under, least, ratio: contrast(tokens[on], tokens[under]) };
      })
        .filter(({ ratio, least }) => ratio < least)
        .map(({ on, under, least, ratio }) => `--${on} on --${under} is ${ratio.toFixed(2)}:1, needs ${least}`);
      assert.deepEqual(failures, []);
    });
  }

  it('gives the dark theme its own value for everything that depends on the background', () => {
    const own = tokensIn(':root[data-theme="dark"]');
    // Objects rather than surfaces: a cloth cover does not change colour when
    // the lights go down, and neither does the ink on its label.
    const same = Object.keys(light).filter((name) => !(name in own));
    assert.deepEqual(same.sort(), [
      'cloth-1', 'cloth-2', 'cloth-3', 'cloth-4', 'cloth-5', 'cloth-6', 'paper-ink',
    ]);
  });
});

describe('THEME.md', () => {
  it('documents every colour, with the value it really has', () => {
    const wrong = [];
    for (const name of Object.keys(light)) {
      const row = theme.split('\n').find((line) => line.startsWith('|') && line.includes(`\`--${name}\``));
      const text = row ?? theme;
      if (!theme.includes(`\`--${name}\``)) wrong.push(`--${name} is missing`);
      else if (!text.includes(light[name])) wrong.push(`--${name} is ${light[name]}`);
      else if (!text.includes(dark[name])) wrong.push(`--${name} is ${dark[name]} in the dark`);
    }
    assert.deepEqual(wrong, []);
  });

  it('names no token that does not exist', () => {
    const declared = new Set([...css.matchAll(/^\s*--([\w-]+):/gm)].map(([, name]) => name));
    const mentioned = [...theme.matchAll(/`--([\w-]+)`/g)].map(([, name]) => name);
    // Modifiers of a class are written the same way in the components table.
    const modifiers = new Set(['ghost', 'quiet', 'danger', 'warn']);
    assert.deepEqual(mentioned.filter((name) => !declared.has(name) && !modifiers.has(name)), []);
  });
});

describe('next.css', () => {
  it('uses no colour that is not a token, outside the tokens themselves', () => {
    const rules = css
      .slice(css.indexOf('2. Reset and flow */'))
      .replace(/\/\*[\s\S]*?\*\//g, '')
      // On paper there is no theme.
      .replace(/@media print \{[\s\S]*?\n\}/g, '');
    const stray = [...rules.matchAll(/#[0-9a-f]{3,8}\b/gi)].map(([hex]) => hex);
    assert.deepEqual(stray, []);
  });
});
