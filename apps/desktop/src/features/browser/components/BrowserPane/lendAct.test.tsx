// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { nextSessionId } from '@goodboy/types/testing';
import { importStore, STORE_IMPORT_TIMEOUT_MS } from '../../../../store/storyHarness';
import { READ_ONLY_FACTS } from '../../../../__tests__/helpers/lendFixtures';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import type { BrowserLend, BrowserLendAsk } from '../../../../store/slices/browser-lend/types';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import type { BrowserLendFacts } from '../../types';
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

const lendOf = (patch: Partial<BrowserLend>): BrowserLend => ({
  tabId: 'live-invoices',
  sessionId: SESSION,
  origin: 'https://acme.test',
  state: 'lent',
  endReason: null,
  lastRead: null,
  readKinds: [],
  ...READ_ONLY_FACTS,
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
  fields: [],
  ...patch,
});

const FIELDS = [
  { label: 'Customer', value: 'Northwind' },
  { label: 'Amount', value: '1,200.00' },
  { label: 'Due', value: '2026-12-31' },
];

const factsOf = (lend: BrowserLend) => {
  const lends: BrowserLendFacts = {
    shown: lend,
    canLendShown: false,
    canLendTab: () => false,
    isLentTab: () => true,
    lend: vi.fn(),
    takeBack: vi.fn(),
    letAct: vi.fn(),
    answer: vi.fn(),
    dismiss: vi.fn(),
  };
  return lends;
};

const show = (lend: BrowserLend) => {
  const lends = factsOf(lend);
  render(<BrowserLendLine lends={lends} tab={TAB} />);
  return lends;
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

afterEach(cleanup);

describe('the lend line while read only', () => {
  it('offers Let it click and type and sends the press to the tab', () => {
    const lends = show(lendOf({}));

    fireEvent.click(screen.getByRole('button', { name: 'Let it click and type' }));

    expect(lends.letAct).toHaveBeenCalledExactlyOnceWith({ tab: TAB });
    screen.getByRole('button', { name: 'Take back' });
  });

  it('offers nothing to turn on when the tab cannot act', () => {
    show(lendOf({ isActSupported: false }));

    expect(screen.queryByRole('button', { name: 'Let it click and type' })).toBeNull();
  });
});

describe('the lend line with the right to act', () => {
  it('says what the Lead can do and that it asks first', () => {
    show(lendOf({ canAct: true }));

    screen.getByText(
      'The Lead can click and type here while the tab stays on acme.test. It asks before it sends, buys or deletes.',
    );
    expect(screen.queryByRole('button', { name: 'Let it click and type' })).toBeNull();
    screen.getByRole('button', { name: 'Take back' });
  });

  it.each([
    [
      { at: AT, kind: 'type', label: 'Customer', text: 'Northwind 42' } as const,
      'Typed "Northwind 42" in Customer, at',
    ],
    [
      { at: AT, kind: 'click', label: 'Open filters', text: null } as const,
      'Pressed Open filters, at',
    ],
    [
      { at: AT, kind: 'choose', label: 'Status', text: 'Paid' } as const,
      'Picked Paid in Status, at',
    ],
    [{ at: AT, kind: 'scroll', label: '', text: null } as const, 'Scrolled the page, at'],
    [
      { at: AT, kind: 'click', label: '', text: null } as const,
      'Pressed a button with no name, at',
    ],
  ])('says the last act: %#', (lastAct, start) => {
    show(lendOf({ canAct: true, lastAct }));

    expect(screen.getByRole('status').textContent).toBe(`${start} ${formatClock({ at: AT })}.`);
  });

  it('says the Lead stopped waiting after a turn that ended', () => {
    show(lendOf({ canAct: true, askEnd: 'turnEnded' }));

    expect(screen.getByRole('status').textContent).toBe(
      'The Lead stopped waiting. Nothing was pressed.',
    );
  });

  it('says the Lead does not act on a sign in page and who does the sign in', () => {
    show(lendOf({ canAct: true, isAtSignIn: true }));

    expect(screen.getByRole('status').textContent).toBe(
      'This page wants a sign in. Do it yourself, then ask again.',
    );
  });

  it.each([
    ['pageMoved', 'The page moved on. Nothing was pressed.'],
    ['pageChanged', 'The page changed, so the Lead stopped. Look at it before you ask again.'],
    ['controlGone', 'The control is gone. Nothing was pressed.'],
    ['covered', 'Something covers the control. Nothing was pressed.'],
    ['pageSlow', 'The page was slow. Look at it before you ask again.'],
    ['failed', 'It did not go through. Nothing was pressed.'],
  ] as const)('says why a yes did not press: %s', (askEnd, line) => {
    show(lendOf({ canAct: true, askEnd }));

    expect(screen.getByRole('status').textContent).toBe(line);
  });
});

describe('an ask on the line', () => {
  it('asks to press, lists the fields and answers on the line only', () => {
    const lends = show(lendOf({ canAct: true, ask: askOf({ fields: FIELDS }) }));

    expect(screen.getByRole('status').textContent).toBe('Let the Lead press "Send invoice"?');
    screen.getByText('Northwind');
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Let it press',
      "Don't press",
      'Take back',
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Let it press' }));
    fireEvent.click(screen.getByRole('button', { name: "Don't press" }));

    expect(lends.answer).toHaveBeenNthCalledWith(1, { tab: TAB, askId: 'ask-1', isAllowed: true });
    expect(lends.answer).toHaveBeenNthCalledWith(2, { tab: TAB, askId: 'ask-1', isAllowed: false });
  });

  it('quotes page text and says a control with no name in plain words', () => {
    show(lendOf({ canAct: true, ask: askOf({ label: '' }) }));
    expect(screen.getByRole('status').textContent).toBe(
      'Let the Lead press a button with no name?',
    );
    cleanup();

    show(lendOf({ canAct: true, ask: askOf({ kind: 'type', label: '', text: 'Hi' }) }));
    expect(screen.getByRole('status').textContent).toBe(
      'Let the Lead write this in a field with no name?',
    );
  });

  it('shows the visible text first and the other name after it', () => {
    show(lendOf({ canAct: true, ask: askOf({ label: 'Pay now', also: 'Complete order' }) }));

    expect(screen.getByRole('status').textContent).toBe(
      'Let the Lead press "Pay now" (named "Complete order")?',
    );
  });

  it('names the address a submit sends to', () => {
    show(lendOf({ canAct: true, ask: askOf({ label: 'Save', to: '/billing/close' }) }));

    expect(screen.getByRole('status').textContent).toBe(
      'Let the Lead press "Save" and send to "/billing/close"?',
    );
  });

  it('adds the fields the page script did not list to the count', () => {
    const many = Array.from({ length: 10 }, (_, index) => ({
      label: `Field ${index + 1}`,
      value: `Value ${index + 1}`,
    }));
    show(lendOf({ canAct: true, ask: askOf({ fields: many, moreFields: 11 }) }));

    screen.getByText('and 13 more fields');
  });

  it('cuts the fields at eight and counts the rest', () => {
    const many = Array.from({ length: 11 }, (_, index) => ({
      label: `Field ${index + 1}`,
      value: `Value ${index + 1}`,
    }));
    show(lendOf({ canAct: true, ask: askOf({ fields: many }) }));

    screen.getByText('Field 8');
    expect(screen.queryByText('Field 9')).toBeNull();
    screen.getByText('and 3 more fields');
  });

  it('shows the full text of a write ask and offers to write', () => {
    const text = Array.from({ length: 12 }, (_, index) => `Line ${index + 1} for Northwind`).join(
      '\n',
    );
    show(lendOf({ canAct: true, ask: askOf({ kind: 'type', label: 'Comment', text }) }));

    expect(screen.getByRole('status').textContent).toBe('Let the Lead write this in "Comment"?');
    expect(document.querySelector('[data-browser-ask-text]')?.textContent).toBe(text);
    screen.getByRole('button', { name: 'Let it write' });
    screen.getByRole('button', { name: "Don't write" });
  });

  it('shows what a page wrote as plain text', () => {
    show(
      lendOf({
        canAct: true,
        ask: askOf({ fields: [{ label: 'Note', value: '<b>Pay now</b>' }] }),
      }),
    );

    screen.getByText('<b>Pay now</b>');
    expect(document.querySelector('[data-browser-ask-details] b')).toBeNull();
  });
});
