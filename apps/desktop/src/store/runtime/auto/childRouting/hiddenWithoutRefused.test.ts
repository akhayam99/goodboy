import { describe, expect, it } from 'vitest';
import { hiddenWithoutRefused } from './hiddenWithoutRefused';

describe('hiddenWithoutRefused', () => {
  it('keeps the models the user hid and drops the ones the account refused', () => {
    const blocked = { anthropic: ['opus-5', 'sonnet-5.5'], codex: ['gpt-6.2-sol'] };
    const refused = { codex: ['gpt-6.2-sol'] };
    expect(hiddenWithoutRefused({ blocked, refused })).toEqual({
      anthropic: ['opus-5', 'sonnet-5.5'],
      codex: [],
    });
  });
});
