import { describe, expect, it } from 'vitest';
import { nextSessionId } from '@goodboy/types/testing';
import type { BrowserTab } from '../../store/slices/browser/types';
import { tabListRowsOf } from './tabListRowsOf';
import type { BrowserPageGroup } from './types';

const HERE = nextSessionId();
const OTHER = nextSessionId();

type TabParams = {
  readonly id: string;
  readonly title: string;
  readonly sessionId: typeof HERE | null;
};

const tabOf = ({ id, title, sessionId }: TabParams): BrowserTab => ({
  id,
  sessionId,
  projectId: null,
  url: `https://www.northwind.acme.dev/${id}`,
  title,
  position: 0,
  createdAt: 1,
  updatedAt: 1,
});

const checkout = tabOf({ id: 'checkout', title: 'Checkout', sessionId: HERE });
const sleeper = tabOf({ id: 'sleeper', title: 'Ledger entries', sessionId: HERE });
const payouts = tabOf({ id: 'payouts', title: '', sessionId: OTHER });
const docs = tabOf({ id: 'docs', title: 'Webhook docs', sessionId: null });

const GROUPS: ReadonlyArray<BrowserPageGroup> = [
  { key: 'pins:p', label: 'Pinned · payments-api', sessionId: HERE, tabs: [docs], isPins: true },
  {
    key: 'session:other',
    label: 'Fix notify-relay',
    sessionId: OTHER,
    tabs: [payouts],
    isPins: false,
  },
  {
    key: 'session:here',
    label: 'Ship ledger-core',
    sessionId: HERE,
    tabs: [checkout, sleeper],
    isPins: false,
  },
];

type ListParams = {
  readonly scope: 'session' | 'all';
};

const listOf = ({ scope }: ListParams) =>
  tabListRowsOf({
    groups: GROUPS,
    sessionId: HERE,
    scope,
    titleOf: ({ tab }) => `live ${tab.title}`,
    isAsleep: ({ tab }) => tab.id === 'sleeper',
    isClosed: ({ tab }) => tab.id === 'checkout',
    isElsewhere: ({ tabId }) => tabId === 'payouts',
  });

const tabRowsOf = () =>
  listOf({ scope: 'all' })
    .flatMap((group) => group.rows)
    .flatMap((row) => (row.kind === 'tab' ? [row] : []));

describe('tabListRowsOf', () => {
  it('lists this session first, then the other sessions, then the pins', () => {
    const groups = listOf({ scope: 'all' });

    expect(
      groups.map((group) => [
        group.label,
        group.rows.map((row) => (row.kind === 'tab' ? row.tab.id : '')),
      ]),
    ).toEqual([
      ['This session', ['checkout', 'sleeper']],
      ['Fix notify-relay', ['payouts']],
      ['Pinned · payments-api', ['docs']],
    ]);
  });

  it('keeps only this session under the This session filter', () => {
    const groups = listOf({ scope: 'session' });

    expect(groups.map((group) => group.label)).toEqual(['This session']);
  });

  it('says reloads or asleep for this session and leaves other sessions without a word', () => {
    const rows = tabRowsOf();

    expect(rows.map((row) => [row.tab.id, row.word])).toEqual([
      ['checkout', 'reloads'],
      ['sleeper', 'asleep'],
      ['payouts', null],
      ['docs', null],
    ]);
  });

  it('names a tab of another session by its saved title or host, and shows the host under it', () => {
    const rows = tabRowsOf();

    expect(rows.map((row) => [row.title, row.address])).toEqual([
      ['live Checkout', 'northwind.acme.dev'],
      ['live Ledger entries', 'northwind.acme.dev'],
      ['northwind.acme.dev', 'northwind.acme.dev'],
      ['live Webhook docs', 'northwind.acme.dev'],
    ]);
  });

  it('lets a tab close unless it is pinned, and marks a tab held by another window', () => {
    const rows = tabRowsOf();

    expect(rows.map((row) => [row.tab.id, row.canClose, row.isElsewhere])).toEqual([
      ['checkout', true, false],
      ['sleeper', true, false],
      ['payouts', true, true],
      ['docs', false, false],
    ]);
  });
});
