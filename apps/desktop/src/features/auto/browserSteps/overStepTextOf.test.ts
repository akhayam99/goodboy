import { describe, expect, it } from 'vitest';
import type { BrowserStep, BrowserStepReason, BrowserStepWhat } from '@goodboy/types';
import { aBrowserStep } from '../testing/browserStepFixtures';
import { overStepTextOf } from './overStepTextOf';
import { stepActOf } from './stepActOf';

type Case = readonly [string, Partial<BrowserStep> & Pick<BrowserStep, 'what'>];

const textOf = (step: Case[1]): string =>
  overStepTextOf({ step: aBrowserStep(step), isWhole: false });

const DONE: ReadonlyArray<Case> = [
  ['Opened acme.test', { what: 'open' }],
  ['Opened Orders', { what: 'follow', label: 'Orders' }],
  ['Clicked Edit', { what: 'click', label: 'Edit' }],
  [
    'Typed in Description, 14 lines',
    { what: 'type', label: 'Description', lines: 14, characters: 900 },
  ],
  ['Typed in Title, 32 characters', { what: 'type', label: 'Title', lines: 1, characters: 32 }],
  ['Typed in Title, 1 character', { what: 'type', label: 'Title', lines: 1, characters: 1 }],
  ['Emptied Description', { what: 'empty', label: 'Description' }],
  ['Chose Paid in Status', { what: 'choose', label: 'Status', option: 'Paid' }],
  ['Pressed Enter in Search', { what: 'enter', label: 'Search' }],
  ['Scrolled down', { what: 'scroll', option: 'down' }],
  ['Scrolled up', { what: 'scroll', option: 'up' }],
  ['Read the page', { what: 'read' }],
  ['Attached 2 files to Images', { what: 'attach', label: 'Images', files: ['a.png', 'b.png'] }],
  ['Attached 1 file to Images', { what: 'attach', label: 'Images', files: ['a.png'] }],
  ['Pressed Save', { what: 'click', label: 'Save', isSave: true }],
  ['Pressed Save, as you asked', { what: 'click', label: 'Save', isSave: true, isAsAsked: true }],
  ['Clicked a button', { what: 'click', label: null }],
  ['Clicked a button', { what: 'click', label: '  ' }],
  ['Opened a link', { what: 'follow', label: '' }],
  ['Emptied a field', { what: 'empty', label: null }],
];

const OTHER: ReadonlyArray<Case> = [
  ['You said no to Send', { what: 'click', label: 'Send', outcome: 'refused' }],
  ['You said no to typing in Note', { what: 'type', label: 'Note', outcome: 'refused' }],
  ['Stopped while clicking Edit', { what: 'click', label: 'Edit', outcome: 'ended' }],
  ["Couldn't click Edit", { what: 'click', label: 'Edit', outcome: 'failed' }],
];

const REASONS: Readonly<Record<BrowserStepReason, string>> = {
  gone: 'the button was gone',
  changed: 'the page changed',
  moved: 'the page moved on',
  covered: 'something covered the button',
  notTypable: 'it takes no text',
  focusMoved: 'the page moved to another field',
  noOption: 'that option was not there',
  slow: 'the page was slow',
  signIn: 'the page asked to sign in',
  away: 'the tab was on another site',
  never: 'only you can do that',
  fileRefused: 'the file was refused',
};

const PRESENT: Readonly<Record<BrowserStepWhat, string>> = {
  open: 'opening acme.test',
  follow: 'opening Orders',
  click: 'clicking Orders',
  type: 'typing in Orders',
  empty: 'emptying Orders',
  choose: 'choosing Paid in Orders',
  enter: 'pressing Enter in Orders',
  scroll: 'scrolling Paid',
  read: 'reading the page',
  attach: 'attaching 1 file to Orders',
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

  it.each(Object.entries(REASONS))('says why a click failed: %s', (reason, why) => {
    const found = Object.keys(REASONS).find((key): key is BrowserStepReason => key === reason);
    expect(textOf({ what: 'click', label: 'Edit', outcome: 'failed', reason: found ?? null })).toBe(
      `Couldn't click Edit, ${why}`,
    );
  });

  it.each(ACTS)('says the present %s', (what) => {
    const act = aBrowserStep({ what, label: 'Orders', option: 'Paid', files: ['a.png'] });
    expect(stepActOf({ act, form: 'present', isWhole: false })).toBe(PRESENT[what]);
  });

  it('cuts a long name in the middle and keeps the whole one', () => {
    const label = `Start${' long'.repeat(40)} end`;
    const step = aBrowserStep({ what: 'click', label });

    expect(overStepTextOf({ step, isWhole: false })).toMatch(/^Clicked Start long[^…]*…[^…]* end$/);
    expect(overStepTextOf({ step, isWhole: false }).length).toBeLessThan(70);
    expect(overStepTextOf({ step, isWhole: true })).toBe(`Clicked ${label}`);
  });
});
