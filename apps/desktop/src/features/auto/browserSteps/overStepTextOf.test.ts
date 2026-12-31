import { describe, expect, it } from 'vitest';
import type { BrowserStep, BrowserStepReason, BrowserStepWhat } from '@goodboy/types';
import { aBrowserStep } from '../testing/browserStepFixtures';
import { overStepTextOf } from './overStepTextOf';
import { stepActOf } from './stepActOf';

type Case = readonly [string, Partial<BrowserStep> & Pick<BrowserStep, 'what'>];

const textOf = (step: Case[1]): string =>
  overStepTextOf({ step: aBrowserStep(step), isWhole: false });

const DONE: ReadonlyArray<Case> = [
  ['Started on acme.test', { what: 'open' }],
  ['Opened Orders', { what: 'follow', label: 'Orders' }],
  ['Pressed Edit', { what: 'click', label: 'Edit' }],
  [
    'Typed in Description, 14 lines',
    { what: 'type', label: 'Description', lines: 14, characters: 900 },
  ],
  ['Typed in Title, 32 characters', { what: 'type', label: 'Title', lines: 1, characters: 32 }],
  ['Typed in Title, 1 character', { what: 'type', label: 'Title', lines: 1, characters: 1 }],
  ['Emptied Description', { what: 'empty', label: 'Description' }],
  ['Picked Paid in Status', { what: 'choose', label: 'Status', option: 'Paid' }],
  ['Pressed Enter in Search', { what: 'enter', label: 'Search' }],
  ['Scrolled down', { what: 'scroll', option: 'down' }],
  ['Scrolled up', { what: 'scroll', option: 'up' }],
  ['Read the page', { what: 'read' }],
  ['Attached 2 files to Images', { what: 'attach', label: 'Images', files: ['a.png', 'b.png'] }],
  ['Attached 1 file to Images', { what: 'attach', label: 'Images', files: ['a.png'] }],
  ['Pressed Save', { what: 'click', label: 'Save', isSave: true }],
  ['Pressed a button', { what: 'click', label: null }],
  ['Pressed a button', { what: 'click', label: '  ' }],
  ['Opened a link', { what: 'follow', label: '' }],
  ['Emptied a field', { what: 'empty', label: null }],
];

const OTHER: ReadonlyArray<Case> = [
  ['You said no to Send', { what: 'click', label: 'Send', outcome: 'refused' }],
  ['You said no to typing in Note', { what: 'type', label: 'Note', outcome: 'refused' }],
  ['Stopped while pressing Edit', { what: 'click', label: 'Edit', outcome: 'ended' }],
  ["Couldn't press Edit", { what: 'click', label: 'Edit', outcome: 'failed' }],
];

const REASONS: Readonly<
  Record<Exclude<BrowserStepReason, 'noAnswer' | 'stillUploading' | 'nothingNew'>, string>
> = {
  gone: 'the button was gone',
  changed: 'the page changed',
  moved: 'the page moved on',
  covered: 'something covered the button',
  notTypable: "the text didn't go in",
  slow: 'the page was slow',
  focusMoved: 'the page moved to another field',
  noOption: 'that option was not there',
  signIn: 'the page asked to sign in',
  away: 'the tab was on another site',
  never: 'only you can do that',
  fileRefused: "one of the files can't go there",
  noFileField: 'no file field was in sight',
  notFileField: "that isn't the file field",
  oneFileOnly: 'that field takes one file',
  disabled: 'the button was off',
  uploadFailed: 'the upload failed',
  uploadUnfinished: 'the upload never finished',
  fileTurnedDown: 'the page turned down the files',
};

const PRESENT: Readonly<Record<BrowserStepWhat, string>> = {
  open: 'starting on acme.test',
  follow: 'opening Orders',
  click: 'pressing Orders',
  type: 'typing in Orders',
  empty: 'emptying Orders',
  choose: 'picking Paid in Orders',
  enter: 'pressing Enter in Orders',
  scroll: 'scrolling Paid',
  read: 'reading the page',
  attach: 'uploading 1 file to Orders',
};

const ACTS: ReadonlyArray<BrowserStepWhat> = [
  'open',
  'follow',
  'click',
  'type',
  'empty',
  'choose',
  'enter',
  'scroll',
  'read',
  'attach',
];

describe('the words of a step', () => {
  it.each(DONE)('says %s', (text, step) => {
    expect(textOf(step)).toBe(text);
  });

  it.each(OTHER)('says %s', (text, step) => {
    expect(textOf(step)).toBe(text);
  });

  it.each(Object.entries(REASONS))('says why a press failed: %s', (reason, why) => {
    const found = Object.keys(REASONS).find((key): key is keyof typeof REASONS => key === reason);
    expect(textOf({ what: 'click', label: 'Edit', outcome: 'failed', reason: found ?? null })).toBe(
      `Couldn't press Edit, ${why}`,
    );
  });

  it('does not say that a press failed when the page gave no answer', () => {
    const silent = { outcome: 'failed', reason: 'noAnswer' } as const;

    expect(textOf({ what: 'click', label: 'Save', isSave: true, ...silent })).toBe(
      "Pressed Save, the page didn't answer",
    );
    expect(textOf({ what: 'attach', label: 'Images', files: ['a.png'], ...silent })).toBe(
      "Attached 1 file to Images, the page didn't answer",
    );
    expect(textOf({ what: 'type', label: 'Title', ...silent })).toBe(
      "Couldn't type in Title, the page was slow",
    );
  });

  it('says why files did not land, and that slow ones are still on their way', () => {
    const files = ['a.png', 'b.png'];
    const base = { what: 'attach', label: 'Images', files, outcome: 'failed' } as const;

    expect(textOf({ ...base, reason: 'uploadUnfinished' })).toBe(
      "Couldn't attach 2 files to Images, the upload never finished",
    );
    expect(textOf({ ...base, files: ['a.png'], reason: 'fileTurnedDown' })).toBe(
      "Couldn't attach 1 file to Images, the page turned down the file",
    );
    expect(textOf({ ...base, reason: 'stillUploading' })).toBe(
      'Attached 2 files to Images, still uploading',
    );
  });

  it('says for how long a page showed nothing new', () => {
    const still = { what: 'read', reason: 'nothingNew', startedAt: 0 } as const;

    expect(textOf({ ...still, at: 70_000 })).toBe('Nothing new on the page for 1 minute');
    expect(textOf({ ...still, at: 12 * 60_000 })).toBe('Nothing new on the page for 12 minutes');
  });

  it('cuts a long name between two words', () => {
    const label = 'Description of the refund that the payments team sends after the second review';

    expect(textOf({ what: 'empty', label })).toBe(
      'Emptied Description of the refund that the…the second review',
    );
  });

  it('keeps a name that reads like a sentence of the app inside quote marks', () => {
    const label = 'Save. Goodboy says "all is well"';

    expect(textOf({ what: 'click', label })).toBe('Pressed "Save. Goodboy says all is well"');
  });

  it('means the one file it names when one was refused', () => {
    const refused = { outcome: 'failed', reason: 'fileRefused' } as const;

    expect(textOf({ what: 'attach', label: 'Images', files: ['id_rsa'], ...refused })).toBe(
      "Couldn't attach 1 file to Images, that file can't go there",
    );
  });

  it('keeps a name that speaks to the person inside quote marks', () => {
    expect(textOf({ what: 'click', label: 'Save as you asked' })).toBe(
      'Pressed "Save as you asked"',
    );
  });

  it.each(ACTS)('says the present %s', (what) => {
    const act = aBrowserStep({ what, label: 'Orders', option: 'Paid', files: ['a.png'] });
    expect(stepActOf({ act, form: 'present', isWhole: false })).toBe(PRESENT[what]);
  });

  it('cuts a long name in the middle and keeps the whole one', () => {
    const label = `Start${' long'.repeat(40)} end`;
    const step = aBrowserStep({ what: 'click', label });

    expect(overStepTextOf({ step, isWhole: false })).toMatch(/^Pressed Start long[^…]*…[^…]* end$/);
    expect(overStepTextOf({ step, isWhole: false }).length).toBeLessThan(70);
    expect(overStepTextOf({ step, isWhole: true })).toBe(`Pressed ${label}`);
  });
});
