import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { describe, expect, it } from 'vitest';
import { lookConclusionOf } from './lookConclusionOf';
import { plainTextOf } from './plainTextOf';

describe('plainTextOf', () => {
  it('takes the text back out of an untrusted block', () => {
    const text = untrustedBlock({ source: 'a session title', text: 'Retry webhooks' });

    expect(plainTextOf({ text })).toBe('Retry webhooks');
  });

  it('leaves plain text and null alone', () => {
    expect(plainTextOf({ text: 'Retry webhooks' })).toBe('Retry webhooks');
    expect(plainTextOf({ text: null })).toBeNull();
  });

  it('keeps the screen line free of the fence', () => {
    const title = untrustedBlock({ source: 'a session title', text: 'Retry webhooks' });

    expect(
      lookConclusionOf({ tool: 'look.screen', data: { place: 'Board', session: { title } } }),
    ).toBe('On Board, in Retry webhooks');
  });
});
