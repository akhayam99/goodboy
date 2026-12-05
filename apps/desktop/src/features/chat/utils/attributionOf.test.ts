import { describe, expect, it } from 'vitest';
import { attributionOf } from './attributionOf';

describe('attributionOf', () => {
  it('names the mark and model, with provider, effort and route in the hover', () => {
    const shown = attributionOf({
      provider: 'anthropic',
      model: 'claude-opus-5',
      effort: 'high',
      route: 'CLI login',
    });
    expect(shown?.provider).toBe('anthropic');
    expect(shown?.label).toBe('Opus 5');
    expect(shown?.hover).toBe('Claude · Opus 5 · High · CLI login');
  });

  it('leaves the route out when it is not stored, never a guess', () => {
    expect(attributionOf({ provider: 'anthropic', model: 'claude-opus-5' })?.hover).toBe(
      'Claude · Opus 5',
    );
  });

  it('shows both models on a fallback, the reason in the hover', () => {
    const shown = attributionOf({
      provider: 'anthropic',
      model: 'claude-sonnet-5',
      asked: { provider: 'codex', model: 'gpt-5' },
      reason: 'Codex hit a usage limit',
    });
    expect(shown?.label).toMatch(/^Codex .+ → Claude Sonnet 5$/);
    expect(shown?.hover).toMatch(/^Codex hit a usage limit · /);
  });

  it('shows one model when the asked one ran', () => {
    const shown = attributionOf({
      provider: 'anthropic',
      model: 'claude-opus-5',
      asked: { provider: 'anthropic', model: 'claude-opus-5' },
      reason: 'pinned',
    });
    expect(shown?.label).toBe('Opus 5');
    expect(shown?.hover).toBe('Claude · Opus 5');
  });

  it('names nothing without a model', () => {
    expect(attributionOf({ provider: 'anthropic', model: null })).toBeNull();
  });
});
