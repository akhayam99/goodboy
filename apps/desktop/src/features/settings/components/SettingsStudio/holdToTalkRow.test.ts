// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isHoldToTalkRowShown } from './holdToTalkRow';

describe('isHoldToTalkRowShown', () => {
  it('shows on the everywhere list on a Mac with no search', () => {
    expect(isHoldToTalkRowShown({ domain: 'everywhere', query: '', hasFnKey: true })).toBe(true);
  });

  it('never shows off a Mac', () => {
    expect(isHoldToTalkRowShown({ domain: 'everywhere', query: '', hasFnKey: false })).toBe(false);
  });

  it('never shows under another list', () => {
    expect(isHoldToTalkRowShown({ domain: 'terminal', query: '', hasFnKey: true })).toBe(false);
  });

  it('follows the search by its words and by its key', () => {
    expect(isHoldToTalkRowShown({ domain: 'everywhere', query: 'hold', hasFnKey: true })).toBe(
      true,
    );
    expect(isHoldToTalkRowShown({ domain: 'everywhere', query: 'fn', hasFnKey: true })).toBe(true);
    expect(isHoldToTalkRowShown({ domain: 'everywhere', query: 'terminal', hasFnKey: true })).toBe(
      false,
    );
  });
});
