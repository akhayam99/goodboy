import { describe, expect, it } from 'vitest';
import shared from './harmless-mentions.fixture.json';
import { harmlessMentionsOf } from './harmlessMentionsOf';

describe('harmlessMentionsOf', () => {
  it.each(shared)('writes the words Rust writes: $name', ({ text, harmless }) => {
    expect(harmlessMentionsOf({ text })).toBe(harmless);
  });

  it('never lets a mention wrapped many times come out whole', () => {
    const wrapped = `${'<!'.repeat(4_000)}everyone${'>'.repeat(4_000)}`;
    expect(harmlessMentionsOf({ text: wrapped })).not.toContain('<!everyone>');
    const labels = `${'<!subteam^S1|'.repeat(50)}<!here>${'>'.repeat(50)}`;
    expect(harmlessMentionsOf({ text: labels })).not.toContain('<!here>');
  });
});
