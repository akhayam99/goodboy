import { describe, expect, it } from 'vitest';
import { CURSOR_CHAT_REFUSALS } from './cursorChatRefusals';

describe('CURSOR_CHAT_REFUSALS', () => {
  it('points an untrusted agent config to the Rules tab of Workspace', () => {
    expect(CURSOR_CHAT_REFUSALS.get('cursor_config_untrusted')).toContain('Workspace, Rules');
  });
});
