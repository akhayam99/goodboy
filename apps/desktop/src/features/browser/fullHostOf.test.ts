import { describe, expect, it } from 'vitest';
import { fullHostOf } from './fullHostOf';

describe('the host a person compares with another', () => {
  it('keeps www and the port', () => {
    expect(fullHostOf({ url: 'https://www.acme.test/orders' })).toBe('www.acme.test');
    expect(fullHostOf({ url: 'https://acme.test:8443' })).toBe('acme.test:8443');
  });

  it('answers the text itself when it is no address', () => {
    expect(fullHostOf({ url: 'acme' })).toBe('acme');
  });
});
