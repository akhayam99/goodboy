import { describe, expect, it } from 'vitest';
import { addressPartsOf } from './addressPartsOf';

describe('addressPartsOf', () => {
  it('splits the host from the path and the query', () => {
    expect(addressPartsOf({ url: 'https://www.northwind.dev/docs/retry?page=2' })).toEqual({
      host: 'northwind.dev',
      path: '/docs/retry?page=2',
    });
  });

  it('has no path for the root of a site', () => {
    expect(addressPartsOf({ url: 'http://localhost:5173/' })).toEqual({
      host: 'localhost:5173',
      path: '',
    });
  });

  it('keeps the whole text as the host when it is not an address', () => {
    expect(addressPartsOf({ url: 'not an address' })).toEqual({
      host: 'not an address',
      path: '',
    });
  });
});
