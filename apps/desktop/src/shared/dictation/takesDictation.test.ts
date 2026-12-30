// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { takesDictation } from './takesDictation';

type HtmlParams = {
  readonly html: string;
};

const fieldIn = ({ html }: HtmlParams): HTMLElement => {
  const root = document.createElement('div');
  root.innerHTML = html;
  document.body.append(root);
  const field = root.querySelector<HTMLElement>('[data-field]');
  if (field === null) {
    throw new Error('no field in the html');
  }
  return field;
};

const TAKEN: ReadonlyArray<string> = [
  '<input data-field aria-label="Session name">',
  '<input data-field type="search" placeholder="Search projects">',
  '<label>Note<textarea data-field></textarea></label>',
  '<div data-field contenteditable="true" aria-label="Note"></div>',
  '<div data-field contenteditable="true" title="Keyboard notes"></div>',
  '<input data-field aria-label="Keyword of the task">',
];

const REFUSED: ReadonlyArray<readonly [string, string]> = [
  ['a password', '<input data-field type="password" aria-label="Password">'],
  ['a number', '<input data-field type="number" aria-label="Limit">'],
  ['a date', '<input data-field type="date" aria-label="Day">'],
  ['a time', '<input data-field type="time" aria-label="Hour">'],
  ['an email', '<input data-field type="email" aria-label="Address">'],
  ['a link', '<input data-field type="url" aria-label="Address">'],
  ['a link by its name', '<input data-field aria-label="Base URL">'],
  ['a pasted link', '<input data-field aria-label="Figma frame link">'],
  [
    'a link by its hint',
    '<input data-field aria-label="Repository address" placeholder="https://git.example/cascadia">',
  ],
  ['an amount', '<input data-field inputmode="decimal" aria-label="Limit">'],
  ['a field with no name', '<input data-field>'],
  ['a disabled field', '<textarea data-field disabled aria-label="Note"></textarea>'],
  ['a read only field', '<input data-field readonly aria-label="Note">'],
  ['a locked rich field', '<div data-field contenteditable="false" aria-label="Note"></div>'],
  ['the terminal', '<div class="xterm"><textarea data-field aria-label="Input"></textarea></div>'],
  ['a marked place', '<div data-no-dictation><input data-field aria-label="Name"></div>'],
  ['a key by its label', '<label>API key<input data-field></label>'],
  ['a token by its hint', '<input data-field aria-label="Value" placeholder="Paste the token">'],
  ['a secret by its id', '<input data-field aria-label="Value" id="clientSecret">'],
  [
    'a code sent by message',
    '<input data-field aria-label="Code from the message" autocomplete="one-time-code">',
  ],
  [
    'a field beside a password with no mark',
    '<form><input data-field aria-label="Server"><input type="password" aria-label="x"></form>',
  ],
  [
    'a field in a part of a form whose password is outside that part',
    '<form><fieldset><input data-field aria-label="Server"></fieldset><input type="password"></form>',
  ],
];

afterEach(() => {
  document.body.replaceChildren();
});

describe('the fields that take spoken text', () => {
  it.each(TAKEN)('takes %s', (html) => {
    expect(takesDictation({ element: fieldIn({ html }) })).toBe(true);
  });

  it.each(REFUSED)('refuses %s', (_why, html) => {
    expect(takesDictation({ element: fieldIn({ html }) })).toBe(false);
  });
});
