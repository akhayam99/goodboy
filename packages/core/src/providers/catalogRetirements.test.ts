import { describe, expect, it } from 'vitest';
import { MODEL_CATALOGS } from './catalogs';
import { modelHasEffortAxis } from './modelHasEffortAxis';
import { resolveStoredModelSelection } from './resolveStoredModelSelection';

describe('catalog retirements of December 2026', () => {
  it('no longer lists Sonnet 4.5, which Anthropic retired on November 30', () => {
    const keys = MODEL_CATALOGS.anthropic.map((model) => model.key);
    expect(keys).not.toContain('sonnet-4.5');
  });

  it.each(['claude-sonnet-4-5', 'sonnet-4.5'])(
    'moves a saved Sonnet 4.5 pick (%s) to the current Sonnet and reports it as legacy',
    (id) => {
      expect(resolveStoredModelSelection({ provider: 'anthropic', id })).toEqual({
        selection: { key: 'sonnet-5.5' },
        report: { kind: 'legacy', id },
      });
      expect(resolveStoredModelSelection({ provider: 'anthropic', id, effort: 'high' })).toEqual({
        selection: { key: 'sonnet-5.5', effort: 'high' },
        report: { kind: 'legacy', id },
      });
    },
  );

  it('keeps GPT-5.6 Sol selectable but legacy, since Codex took it off its picker', () => {
    const sol = MODEL_CATALOGS.codex.find((model) => model.key === 'gpt-5.6-sol');
    expect(sol?.legacy).toBe(true);
  });

  it('defaults Sonnet 5 and Sonnet 4.6 to high effort, as Claude Code does', () => {
    for (const key of ['sonnet-5', 'sonnet-4.6']) {
      const model = MODEL_CATALOGS.anthropic.find((candidate) => candidate.key === key);
      expect(model?.defaultEffort, key).toBe('high');
    }
  });

  it('offers no effort axis on the Kimi K2 models, which only switch thinking on or off', () => {
    const k2 = MODEL_CATALOGS.moonshot.filter((model) => model.key.startsWith('kimi-k2'));
    expect(k2.length).toBeGreaterThan(0);
    for (const model of k2) {
      expect(modelHasEffortAxis({ model }), model.key).toBe(false);
    }
  });

  it('drops a saved effort on a Kimi K2 model instead of sending one the provider refuses', () => {
    expect(
      resolveStoredModelSelection({ provider: 'moonshot', id: 'kimi-k2.6', effort: 'high' }),
    ).toEqual({ selection: { key: 'kimi-k2.6' }, report: null });
  });
});
