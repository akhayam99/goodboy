import { describe, expect, it } from 'vitest';
import { CHAT_PREFIX_RE, CHAT_PREFIXES, composerPlaceholder } from './lib';

describe('CHAT_PREFIX_RE', () => {
  it('matches single-token command prefixes', () => {
    expect(CHAT_PREFIX_RE.test('$build')).toBe(true);
  });

  it('leaves the workflow and agent tokens as plain text', () => {
    expect(CHAT_PREFIX_RE.test('@agent')).toBe(false);
    expect(CHAT_PREFIX_RE.test('~release-check')).toBe(false);
  });

  it('does not recognise / as a live prefix', () => {
    expect(CHAT_PREFIX_RE.test('/cmd')).toBe(false);
  });

  it('accepts every prefix the grammar advertises', () => {
    for (const prefix of CHAT_PREFIXES) {
      expect(CHAT_PREFIX_RE.test(`${prefix.symbol}x`), prefix.symbol).toBe(true);
    }
  });

  it('tolerates leading whitespace', () => {
    expect(CHAT_PREFIX_RE.test('  $build')).toBe(true);
  });

  it('rejects plain text', () => {
    expect(CHAT_PREFIX_RE.test('hello')).toBe(false);
  });

  it('rejects a prefix followed by a space and more text', () => {
    expect(CHAT_PREFIX_RE.test('$build now')).toBe(false);
  });
});

describe('composerPlaceholder', () => {
  it('leads with the first-message prompt over any other state', () => {
    expect(
      composerPlaceholder({
        firstMessagePrompt: 'What should Scout look into?',
        agentNoun: 'Scout',
      }),
    ).toBe('What should Scout look into?');
  });

  it('names the agent once a first message exists, running or not', () => {
    expect(composerPlaceholder({ firstMessagePrompt: null, agentNoun: 'Implementer' })).toBe(
      'Message Implementer',
    );
    expect(composerPlaceholder({ firstMessagePrompt: null, agentNoun: 'Lead' })).toBe(
      'Message the Lead',
    );
  });

  it('falls back to the agent when no role is known', () => {
    expect(composerPlaceholder({ firstMessagePrompt: null, agentNoun: null })).toBe(
      'Message the agent',
    );
  });

  it('never carries prefix syntax, learned from the + menu instead', () => {
    const placeholder = composerPlaceholder({ firstMessagePrompt: null, agentNoun: null });
    for (const prefix of CHAT_PREFIXES) {
      expect(placeholder).not.toContain(prefix.symbol);
    }
  });
});
