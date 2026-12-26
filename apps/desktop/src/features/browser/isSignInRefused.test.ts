import { describe, expect, it } from 'vitest';
import { isSignInRefused } from './isSignInRefused';
import type { BrowserConsoleEntry, BrowserRequestType } from './types';

type RequestParams = {
  readonly text: string;
  readonly status: number;
  readonly type?: BrowserRequestType;
  readonly responseBody?: string | null;
};

const requestOf = ({
  text,
  status,
  type = 'fetch',
  responseBody = null,
}: RequestParams): BrowserConsoleEntry => ({
  seq: 1,
  kind: 'network',
  level: 'error',
  text,
  source: null,
  method: 'POST',
  status,
  network: {
    id: 'r1',
    type,
    start: 0,
    duration: 10,
    size: 10,
    requestHeaders: [],
    responseHeaders: [],
    requestBody: null,
    responseBody,
    socket: null,
  },
  error: null,
});

const SEARCH_URL = 'https://www.search.example/results?q=northwind';

describe('isSignInRefused on a public site', () => {
  it('ignores the refused calls a search page makes on its own', () => {
    for (const entry of [
      requestOf({ text: '/log', status: 401 }),
      requestOf({ text: '/history', status: 403 }),
      requestOf({ text: 'https://ads.cascadia.example/login', status: 401 }),
      requestOf({ text: '/suggest', status: 200, responseBody: '{"code":"UNAUTHENTICATED"}' }),
    ]) {
      expect(isSignInRefused({ entry, pageUrl: SEARCH_URL })).toBe(false);
    }
  });

  it('hears a page and a sign-in that were refused', () => {
    expect(
      isSignInRefused({
        entry: requestOf({ text: '/orders', status: 401, type: 'doc' }),
        pageUrl: 'https://app.acme.example/orders',
      }),
    ).toBe(true);
    expect(
      isSignInRefused({
        entry: requestOf({ text: 'https://api.acme.example/login', status: 403 }),
        pageUrl: 'https://app.acme.example/',
      }),
    ).toBe(true);
  });
});

describe('isSignInRefused on an app of this Mac', () => {
  it('hears any call the app refused', () => {
    expect(
      isSignInRefused({
        entry: requestOf({ text: '/graphql', status: 401 }),
        pageUrl: 'http://localhost:5005/start',
      }),
    ).toBe(true);
  });
});
