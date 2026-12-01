import { describe, expect, it } from 'vitest';
import { isSignInEntry } from './isSignInEntry';
import type { BrowserConsoleEntry, BrowserRequestType } from './types';

type EntryParams = Partial<BrowserConsoleEntry> & {
  readonly requestType?: BrowserRequestType;
  readonly responseBody?: string | null;
};

const entryOf = ({
  requestType,
  responseBody = null,
  ...rest
}: EntryParams): BrowserConsoleEntry => ({
  seq: 1,
  kind: 'console',
  level: 'info',
  text: '',
  source: null,
  method: null,
  status: null,
  network:
    requestType === undefined
      ? null
      : {
          id: 'r1',
          type: requestType,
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
  ...rest,
});

describe('isSignInEntry', () => {
  it('reads a refused page request as a sign-in error', () => {
    expect(
      isSignInEntry({
        entry: entryOf({ kind: 'network', status: 401, requestType: 'fetch', text: '/graphql' }),
      }),
    ).toBe(true);
    expect(
      isSignInEntry({
        entry: entryOf({ kind: 'network', status: 403, requestType: 'doc', text: '/start' }),
      }),
    ).toBe(true);
  });

  it('reads an UNAUTHENTICATED answer that came with status 200', () => {
    expect(
      isSignInEntry({
        entry: entryOf({
          kind: 'network',
          status: 200,
          requestType: 'fetch',
          text: '/graphql',
          responseBody: '{"errors":[{"extensions":{"code":"UNAUTHENTICATED"}}]}',
        }),
      }),
    ).toBe(true);
  });

  it('ignores a refused image and a plain failure', () => {
    expect(
      isSignInEntry({
        entry: entryOf({ kind: 'network', status: 403, requestType: 'img', text: '/logo.png' }),
      }),
    ).toBe(false);
    expect(
      isSignInEntry({
        entry: entryOf({ kind: 'network', status: 500, requestType: 'fetch', text: '/graphql' }),
      }),
    ).toBe(false);
  });

  it('reads an error line that names the missing sign-in', () => {
    expect(
      isSignInEntry({
        entry: entryOf({ kind: 'error', level: 'error', text: 'Northwind: not signed in' }),
      }),
    ).toBe(true);
    expect(
      isSignInEntry({ entry: entryOf({ level: 'info', text: 'user is unauthenticated' }) }),
    ).toBe(false);
  });
});
