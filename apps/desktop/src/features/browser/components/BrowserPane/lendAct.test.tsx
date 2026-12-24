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
    expect(screen.getByRole('button', { name: 'Take back' })).toBeTruthy();
  });

  it('offers nothing to turn on when the tab cannot act', () => {
    show(lendOf({ isActSupported: false }));

    expect(screen.queryByRole('button', { name: 'Let it click and type' })).toBeNull();
  });
});

describe('the lend line with the right to act', () => {
  it('says what the Lead can do and that it asks first', () => {
    show(lendOf({ canAct: true }));

    expect(
      screen.getByText(
        'The Lead can click and type here while the tab stays on acme.test. It asks before it sends, buys or deletes.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Let it click and type' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Take back' })).toBeTruthy();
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
    [{ at: AT, kind: 'scroll', label: 'the page', text: null } as const, 'Scrolled the page, at'],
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

  it('says the Lead does not act on a sign in page', () => {
    show(lendOf({ canAct: true, isAtSignIn: true }));

    expect(screen.getByRole('status').textContent).toBe(
      'The Lead does not act on a sign in page. Sign in and it continues.',
    );
  });
});

describe('an ask on the line', () => {
  it('asks to press, lists the fields and answers on the line only', () => {
    const lends = show(lendOf({ canAct: true, ask: askOf({ fields: FIELDS }) }));

    expect(screen.getByRole('status').textContent).toBe('Let the Lead press "Send invoice"?');
    expect(screen.getByText('Northwind')).toBeTruthy();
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

  it('cuts the fields at eight and counts the rest', () => {
    const many = Array.from({ length: 11 }, (_, index) => ({
      label: `Field ${index + 1}`,
      value: `Value ${index + 1}`,
    }));
    show(lendOf({ canAct: true, ask: askOf({ fields: many }) }));

    expect(screen.getByText('Field 8')).toBeTruthy();
    expect(screen.queryByText('Field 9')).toBeNull();
    expect(screen.getByText('and 3 more fields')).toBeTruthy();
  });

  it('shows the full text of a write ask and offers to write', () => {
    const text = Array.from({ length: 12 }, (_, index) => `Line ${index + 1} for Northwind`).join(
      '\n',
    );
    show(lendOf({ canAct: true, ask: askOf({ kind: 'type', label: 'Comment', text }) }));

    expect(screen.getByRole('status').textContent).toBe('Let the Lead write this in Comment?');
    expect(document.querySelector('[data-browser-ask-text]')?.textContent).toBe(text);
    expect(screen.getByRole('button', { name: 'Let it write' })).toBeTruthy();
    expect(screen.getByRole('button', { name: "Don't write" })).toBeTruthy();
  });

  it('shows what a page wrote as plain text', () => {
    show(
      lendOf({
        canAct: true,
        ask: askOf({ fields: [{ label: 'Note', value: '<b>Pay now</b>' }] }),
      }),
    );

    expect(screen.getByText('<b>Pay now</b>')).toBeTruthy();
    expect(document.querySelector('[data-browser-ask-details] b')).toBeNull();
  });
});
