// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { nextSessionId } from '@goodboy/types/testing';
import { importStore, STORE_IMPORT_TIMEOUT_MS } from '../../../../store/storyHarness';
import { READ_ONLY_FACTS } from '../../../../__tests__/helpers/lendFixtures';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import type { BrowserLend, BrowserLendAsk } from '../../../../store/slices/browser-lend/types';
import type { BrowserLendFacts, BrowserWorker } from '../../types';
import { lendWaitingTextOf } from '../../lendWords';
import { BrowserLendLine } from './BrowserLendLine';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const SESSION = nextSessionId();
const AT = new Date(2026, 11, 24, 14, 2).getTime();

const TAB: BrowserTab = {
  id: 'invoices',
  sessionId: SESSION,
  projectId: null,
  url: 'https://acme.test/invoices',
  title: 'Invoices',
  position: 0,
  createdAt: 1,
  updatedAt: 1,
};

const WORKING: BrowserWorker = { label: 'Scout 2', step: 'working' };
const STARTING: BrowserWorker = { label: 'Scout 2', step: 'starting' };
const RESTING: BrowserWorker = { label: 'Scout 2', step: 'resting' };

const lendOf = (patch: Partial<BrowserLend>): BrowserLend => ({
  tabId: 'live-invoices',
  sessionId: SESSION,
  origin: 'https://acme.test',
  ...READ_ONLY_FACTS,
  canAct: true,
  ...patch,
});

const askOf = (patch: Partial<BrowserLendAsk>): BrowserLendAsk => ({
  id: 'ask-1',
  kind: 'click',
  label: 'Send invoice',
  text: null,
  askedAt: AT,
  also: null,
  to: null,
  moreFields: 0,
  isReplacing: false,
  because: null,
  fields: [],
  ...patch,
});

const FIELDS = [
  { label: 'Customer', value: 'Northwind' },
  { label: 'Amount', value: '1,200.00' },
  { label: 'Due', value: '2026-12-31' },
];

const show = (lend: BrowserLend, worker: BrowserWorker | null = WORKING): BrowserLendFacts => {
  const lends: BrowserLendFacts = {
    shown: lend,
    shownWorker: worker,
    turnTextOf: () => null,
    takeBack: vi.fn(),
    answer: vi.fn(),
  };
  render(<BrowserLendLine lends={lends} tab={TAB} />);
  return lends;
};

const lineText = () => screen.getByRole('status').textContent;

const buttonNames = () => screen.getAllByRole('button').map((button) => button.textContent);

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

afterEach(cleanup);

describe('whose turn it is', () => {
  it('says who works and offers only Take back', () => {
    const lends = show(lendOf({}));

    expect(lineText()).toBe('Scout 2 is working');
    expect(buttonNames()).toEqual(['Take back']);
    fireEvent.click(screen.getByRole('button', { name: 'Take back' }));
    expect(lends.takeBack).toHaveBeenCalledExactlyOnceWith({ tab: TAB });
  });

  it('names the agent by its role while its number is not known', () => {
    show(lendOf({}), null);

    expect(lineText()).toBe('The Scout has this tab');
  });

  it('does not say an agent works after its turn ended', () => {
    show(
      lendOf({ lastAct: { at: AT, kind: 'click', label: 'Open filters', text: null } }),
      RESTING,
    );

    expect(lineText()).toBe('Scout 2 has this tab · Pressed Open filters');
  });

  it('says the agent starts by itself while the page is not ready', () => {
    show(lendOf({ isReady: false }), STARTING);

    expect(lineText()).toBe('Scout 2 starts when the page is ready');
  });

  it.each([
    ['on the sign in page of the site', { isAtSignIn: true }],
    ['on the sign in page of another site', { isAway: true, isAtSignIn: true }],
  ])('asks for the sign in before the start %s', (_place, facts) => {
    show(lendOf({ isReady: false, ...facts }), STARTING);

    expect(lineText()).toBe('Your turn: sign in or open another page. Scout 2 starts by itself.');
  });

  it('says which site opened instead of asking for a sign in', () => {
    show(lendOf({ isReady: false, isAway: true }), STARTING);
    expect(lineText()).toBe('Scout 2 starts when the page is ready');
    cleanup();

    show(lendOf({ isReady: false, isAway: true, place: 'https://www.acme.test' }), STARTING);
    expect(lineText()).toBe(
      'Your turn: this opened www.acme.test, not acme.test. Answer in the chat.',
    );
  });

  it('sends the person to the chat when the page that opened is not secure', () => {
    show(lendOf({ isReady: false, isAway: true, isInsecure: true }), STARTING);
    expect(lineText()).toBe("Your turn: this page isn't secure. Answer in the chat.");
  });

  it('says where the tab is during the work once its page is there', () => {
    show(lendOf({ isReady: false, isAway: true, place: 'https://www.acme.test' }));
    expect(lineText()).toBe('Waiting: this tab is on www.acme.test, not acme.test');
  });

  it('asks for the sign in during the work and promises no start', () => {
    show(lendOf({ isReady: false, isAway: true, isAtSignIn: true }));

    expect(lineText()).toBe('Your turn: sign in or open another page');
  });

  it('says the tab left its site and never the last act there', () => {
    show(
      lendOf({
        isAway: true,
        isReady: false,
        lastAct: { at: AT, kind: 'click', label: 'Open filters', text: null },
      }),
    );

    expect(lineText()).toBe('Waiting: this tab left acme.test');
  });
});

describe('the last act on the line', () => {
  it.each([
    [
      { at: AT, kind: 'type', label: 'Customer', text: 'Northwind 42' } as const,
      'Typed "Northwind 42" in Customer',
    ],
    [{ at: AT, kind: 'type', label: 'Description', text: '' } as const, 'Emptied Description'],
    [{ at: AT, kind: 'click', label: 'Open filters', text: null } as const, 'Pressed Open filters'],
    [
      { at: AT, kind: 'choose', label: 'Date range', text: 'Last 7 days' } as const,
      'Picked Last 7 days in Date range',
    ],
    [{ at: AT, kind: 'enter', label: 'Search', text: null } as const, 'Pressed Enter in Search'],
    [{ at: AT, kind: 'attach', label: 'Statement', text: null } as const, 'Attached to Statement'],
    [{ at: AT, kind: 'scroll', label: '', text: null } as const, 'Scrolled the page'],
    [{ at: AT, kind: 'click', label: '', text: null } as const, 'Pressed a button with no name'],
  ])('says the last act: %#', (lastAct, words) => {
    show(lendOf({ lastAct }));

    expect(lineText()).toBe(`Scout 2 is working · ${words}`);
  });

  it.each([
    ['pageMoved', 'The page moved on. Nothing was pressed.'],
    ['pageChanged', 'The page changed, so the Scout stopped. Look at it before you ask again.'],
    ['controlGone', 'The control is gone. Nothing was pressed.'],
    ['covered', 'Something covers the control. Nothing was pressed.'],
    ['pageSlow', 'The page was slow. Look at it before you ask again.'],
    ['failed', "It didn't go through. Nothing was pressed."],
  ] as const)('says why a yes did not press: %s', (askEnd, line) => {
    show(lendOf({ askEnd }));

    expect(lineText()).toBe(`Scout 2 is working · ${line}`);
  });
});

describe('an ask on the line', () => {
  it('asks to press, lists the fields and answers on the line only', () => {
    const lends = show(lendOf({ ask: askOf({ fields: FIELDS }) }));

    expect(lineText()).toBe('Your turn: let the Scout press "Send invoice"?');
    screen.getByText('Northwind');
    expect(buttonNames()).toEqual(['Let it press', "Don't press", 'Take back']);

    fireEvent.click(screen.getByRole('button', { name: 'Let it press' }));
    fireEvent.click(screen.getByRole('button', { name: "Don't press" }));

    expect(lends.answer).toHaveBeenNthCalledWith(1, { tab: TAB, askId: 'ask-1', isAllowed: true });
    expect(lends.answer).toHaveBeenNthCalledWith(2, { tab: TAB, askId: 'ask-1', isAllowed: false });
  });

  it('says a control with no name in plain words', () => {
    show(lendOf({ ask: askOf({ label: '' }) }));
    expect(lineText()).toBe('Your turn: let the Scout press a button with no name?');
    cleanup();

    show(lendOf({ ask: askOf({ kind: 'type', label: '', text: 'Hi' }) }));
    expect(lineText()).toBe('Your turn: let the Scout write 2 characters in a field with no name?');
  });

  it('shows the visible text first and the other name after it', () => {
    show(lendOf({ ask: askOf({ label: 'Pay now', also: 'Complete order' }) }));

    expect(lineText()).toBe('Your turn: let the Scout press "Pay now" (named "Complete order")?');
  });

  it('names the address a form sends to', () => {
    show(lendOf({ ask: askOf({ label: 'Save', to: '/billing/close', fields: FIELDS }) }));

    expect(lineText()).toBe('Your turn: let the Scout press "Save" and send to "/billing/close"?');
  });

  it('names the address a link opens and never says it sends', () => {
    show(lendOf({ ask: askOf({ label: 'Delete report', to: '#/reports/12/delete' }) }));

    expect(lineText()).toBe(
      'Your turn: let the Scout press "Delete report" and open "#/reports/12/delete"?',
    );
  });

  it.each([
    [{ kind: 'money', quote: 'Total 240 EUR' }, 'This page mentions money: "Total 240 EUR".'],
    [
      { kind: 'access', quote: 'wants access to your account' },
      'This page mentions access: "wants access to your account".',
    ],
    [{ kind: 'address', quote: '/checkout' }, 'It leads to "/checkout".'],
    [{ kind: 'unread' }, "Part of this page can't be read."],
    [{ kind: 'money', quote: '<b>Total</b>' }, 'This page mentions money: "<b>Total</b>".'],
  ] as const)('says under the question why it asks: %#', (because, text) => {
    show(lendOf({ ask: askOf({ label: 'Continue', because }) }));

    expect(lineText()).toBe('Your turn: let the Scout press "Continue"?');
    expect(document.querySelector('[data-browser-ask-cause]')?.textContent).toBe(text);
  });

  it('gives no reason when the ask came with none', () => {
    show(lendOf({ ask: askOf({ label: 'Send invoice' }) }));

    expect(document.querySelector('[data-browser-ask-cause]')).toBeNull();
  });

  it('adds the fields the page script did not list to the count', () => {
    const many = Array.from({ length: 10 }, (_, index) => ({
      label: `Field ${index + 1}`,
      value: `Value ${index + 1}`,
    }));
    show(lendOf({ ask: askOf({ fields: many, moreFields: 11 }) }));

    screen.getByText('and 13 more fields');
  });

  it('cuts the fields at eight and counts the rest', () => {
    const many = Array.from({ length: 11 }, (_, index) => ({
      label: `Field ${index + 1}`,
      value: `Value ${index + 1}`,
    }));
    show(lendOf({ ask: askOf({ fields: many }) }));

    screen.getByText('Field 8');
    expect(screen.queryByText('Field 9')).toBeNull();
    screen.getByText('and 3 more fields');
  });

  it.each([
    ['report.pdf, 6 bytes', 'attach a file to "Statement"'],
    ['report.pdf, 6 bytes\nshot.png, 1.5 MB', 'attach 2 files to "Statement"'],
  ])('names every file and the site before it attaches: %#', (text, words) => {
    const ask = askOf({ kind: 'attach', label: 'Statement', text });
    show(lendOf({ ask }));

    expect(lineText()).toBe(`Your turn: let the Scout ${words} on acme.test?`);
    expect(lendWaitingTextOf({ lend: lendOf({ ask }) })).toBe(
      `The Scout asks to ${words} on acme.test`,
    );
    expect(document.querySelector('[data-browser-ask-text]')?.textContent).toBe(text);
    screen.getByRole('button', { name: 'Let it attach' });
    screen.getByRole('button', { name: "Don't attach" });
  });

  it('shows the full text of a write ask and offers to write', () => {
    const text = Array.from({ length: 12 }, (_, index) => `Line ${index + 1} for Northwind`).join(
      '\n',
    );
    show(lendOf({ ask: askOf({ kind: 'type', label: 'Comment', text }) }));

    expect(lineText()).toBe(
      `Your turn: let the Scout write ${text.length} characters in "Comment"?`,
    );
    expect(document.querySelector('[data-browser-ask-text]')?.textContent).toBe(text);
    screen.getByRole('button', { name: 'Let it write' });
    screen.getByRole('button', { name: "Don't write" });
  });

  it.each([
    ['é'.repeat(1_240), 'write 1,240 characters in "Comment"'],
    ['👍', 'write 1 character in "Comment"'],
    ['', 'empty "Comment"'],
    ['\n', 'empty "Comment"'],
  ])('says how many characters go into which field: %#', (text, words) => {
    const ask = askOf({ kind: 'type', label: 'Comment', text });
    show(lendOf({ ask }));

    expect(lineText()).toBe(`Your turn: let the Scout ${words}?`);
    expect(lendWaitingTextOf({ lend: lendOf({ ask }) })).toBe(
      `The Scout asks to ${words} on acme.test`,
    );
  });

  it('says that a text takes the place of all the field holds', () => {
    show(
      lendOf({
        ask: askOf({ kind: 'type', label: 'Comment', text: 'Northwind', isReplacing: true }),
      }),
    );

    expect(lineText()).toBe(
      'Your turn: let the Scout replace all that is in "Comment" with 9 characters?',
    );
  });

  it('draws no empty box for a field it asks to empty', () => {
    show(lendOf({ ask: askOf({ kind: 'type', label: 'Comment', text: '\n', isReplacing: true }) }));

    expect(document.querySelector('[data-browser-ask-text]')).toBeNull();
  });

  it('shows what a page wrote as plain text', () => {
    show(lendOf({ ask: askOf({ fields: [{ label: 'Note', value: '<b>Pay now</b>' }] }) }));

    screen.getByText('<b>Pay now</b>');
    expect(document.querySelector('[data-browser-ask-details] b')).toBeNull();
  });
});
