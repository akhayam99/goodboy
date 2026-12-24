import { describe, expect, it } from 'vitest';
import { nextSessionId } from '@goodboy/types/testing';
import type { BrowserTab } from '../../store/slices/browser/types';
import { siteTabOf } from './siteTabOf';

const SITE = 'https://github.com';
const SESSION = nextSessionId();

type RowParams = {
  readonly id: string;
  readonly url: string;
};

const rowOf = ({ id, url }: RowParams): BrowserTab => ({
  id,
  sessionId: SESSION,
  projectId: null,
  url,
  title: '',
  position: 0,
  createdAt: 1,
  updatedAt: 1,
});

const PULL = `${SITE}/acme/ledger-core/pull/318`;
const tabs = [
  rowOf({ id: 'home', url: `${SITE}/` }),
  rowOf({ id: 'pull', url: PULL }),
  rowOf({ id: 'docs', url: 'https://docs.acme.test/' }),
];

describe('the tab a browser step works in', () => {
  it('takes the shown tab of the site, whatever page it is on', () => {
    expect(siteTabOf({ tabs, activeTabId: 'pull', url: `${SITE}/`, site: SITE })?.id).toBe('pull');
  });

  it('takes another tab of the site when the shown one is elsewhere', () => {
    expect(siteTabOf({ tabs, activeTabId: 'docs', url: `${SITE}/`, site: SITE })?.id).toBe('home');
  });

  it('takes a deep page of the site when its root is not open', () => {
    const deep = tabs.filter(({ id }) => id !== 'home');

    expect(siteTabOf({ tabs: deep, activeTabId: 'docs', url: `${SITE}/`, site: SITE })?.id).toBe(
      'pull',
    );
  });

  it('takes only the exact page when the address names one', () => {
    expect(siteTabOf({ tabs, activeTabId: 'home', url: PULL, site: SITE })?.id).toBe('pull');
    expect(
      siteTabOf({ tabs, activeTabId: 'pull', url: `${SITE}/acme/payments-api`, site: SITE }),
    ).toBeNull();
  });
});
