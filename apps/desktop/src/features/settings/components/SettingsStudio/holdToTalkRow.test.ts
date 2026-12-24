// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { HOLD_TO_TALK_ROW, isHoldToTalkRowShown } from './holdToTalkRow';

describe('isHoldToTalkRowShown', () => {
  it('names the fixed key and its action', () => {
    expect(HOLD_TO_TALK_ROW).toMatchObject({ label: 'Hold to talk', keys: 'fn' });
  });

  it('says what to change when the emoji picker opens', () => {
    expect(HOLD_TO_TALK_ROW.hint).toBe('If macOS opens the emoji picker when you release fn:');
    expect(HOLD_TO_TALK_ROW.hintPath).toBe(
      'System Settings › Keyboard › Press globe key to › Do nothing',
    );
  });

  it('shows on the everywhere list on a Mac with no search', () => {
    expect(isHoldToTalkRowShown({ domain: 'everywhere', query: '', isMac: true })).toBe(true);
  });

  it('never shows off a Mac', () => {
    expect(isHoldToTalkRowShown({ domain: 'everywhere', query: '', isMac: false })).toBe(false);
  });

  it('never shows under another list', () => {
    expect(isHoldToTalkRowShown({ domain: 'terminal', query: '', isMac: true })).toBe(false);
  });

  it('follows the search by its words and by its key', () => {
    expect(isHoldToTalkRowShown({ domain: 'everywhere', query: 'hold', isMac: true })).toBe(true);
    expect(isHoldToTalkRowShown({ domain: 'everywhere', query: 'fn', isMac: true })).toBe(true);
    expect(isHoldToTalkRowShown({ domain: 'everywhere', query: 'terminal', isMac: true })).toBe(
      false,
    );
  });
});
