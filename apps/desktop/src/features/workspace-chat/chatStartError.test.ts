import { describe, expect, it } from 'vitest';
import { CHAT_PROVIDER_REFUSAL } from './chatProviderRefusal';
import { chatStartError } from './chatStartError';

describe('chatStartError', () => {
  it('writes the refusal sentence for a not_read_only error', () => {
    const error = chatStartError({
      error: { kind: 'not_read_only', message: 'chat cannot run read-only on gemini' },
    });

    expect(error).toEqual(new Error(CHAT_PROVIDER_REFUSAL));
  });

  it.each([
    ['cursor_project_rules', /own Cursor permissions/],
    ['cursor_project_hooks', /own Cursor hooks/],
    ['cursor_config_untrusted', /trust the agent config/],
    ['cursor_rules_unwritable', /nothing was sent/],
  ])('writes a sentence instead of the code %s', (kind, sentence) => {
    const error = chatStartError({ error: { kind, message: kind } });

    expect(String(error)).toMatch(sentence);
    expect(String(error)).not.toContain(kind);
  });

  it('leaves every other error as it came', () => {
    const database = { kind: 'database', message: 'database error: locked' };

    expect(chatStartError({ error: database })).toBe(database);
    expect(chatStartError({ error: 'plain text' })).toBe('plain text');
    expect(chatStartError({ error: null })).toBeNull();
  });
});
