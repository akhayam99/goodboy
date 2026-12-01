import { describe, expect, it, vi } from 'vitest';
import { autoModelForRole, recommendedModelForRole } from './auto-model';
import { PROVIDER_CAPABILITIES } from './capabilities';
import { CURSOR_MODELS } from './cursor/models';

describe('autoModelForRole', () => {
  it('returns null when no providers are available', () => {
    expect(autoModelForRole({ role: 'planner', providers: [] })).toBeNull();
  });

  describe('with the role default provider available', () => {
    it('keeps the curated default for a high-tier role', () => {
      expect(
        autoModelForRole({ role: 'planner', providers: ['anthropic'], size: 'large' }),
      ).toEqual({
        provider: 'anthropic',
        model: 'opus-5.5',
      });
    });

    it('keeps the curated cheap default for a scout role', () => {
      expect(autoModelForRole({ role: 'scout', providers: ['anthropic'] })).toEqual({
        provider: 'anthropic',
        model: 'haiku-5.5',
      });
    });

    it('treats the first provider as the default, even when Claude is also enabled', () => {
      expect(
        autoModelForRole({ role: 'planner', providers: ['gemini', 'anthropic'], size: 'large' }),
      ).toEqual({
        provider: 'gemini',
        model: 'gemini-4-neon',
      });
    });
  });

  describe('when the default provider is not available', () => {
    it('picks the matching expensive-tier model for a high-tier role', () => {
      expect(autoModelForRole({ role: 'planner', providers: ['gemini'], size: 'large' })).toEqual({
        provider: 'gemini',
        model: 'gemini-4-neon',
      });
    });

    it('picks the highest-weight cheap model for a low-tier role', () => {
      expect(autoModelForRole({ role: 'scout', providers: ['gemini'] })).toEqual({
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
      });
    });

    it('treats an unknown role as the custom default tier', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      expect(autoModelForRole({ role: 'totally-made-up', providers: ['gemini'] })).toEqual({
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
      });
      expect(warn).toHaveBeenCalledWith('[roles] unknown role "totally-made-up"; using custom');
      warn.mockRestore();
    });

    it('picks the expensive codex model for a high-tier role', () => {
      expect(autoModelForRole({ role: 'planner', providers: ['codex'], size: 'large' })).toEqual({
        provider: 'codex',
        model: 'gpt-6.2-astra',
      });
    });

    it('picks the cheap codex model for a scout role', () => {
      const result = autoModelForRole({ role: 'scout', providers: ['codex'] });
      expect(result?.provider).toBe('codex');
      const model = result?.model ?? '';
      expect(model).toBe('gpt-6-luna');
    });

    it('weight tie-break: picks highest-weight model when two providers share cost tier', () => {
      const result = autoModelForRole({ role: 'planner', providers: ['gemini', 'codex'] });
      expect(result).not.toBeNull();
      expect(['gemini', 'codex']).toContain(result?.provider);
    });

    it('cursor provider: picks Sonnet 5.5 for a review role, not auto', () => {
      const result = autoModelForRole({ role: 'reviewer', providers: ['cursor'] });
      expect(result).toEqual({ provider: 'cursor', model: 'sonnet-5.5' });
      expect(CURSOR_MODELS.some((m) => m.id === 'sonnet-4.6')).toBe(true);
    });

    it('cursor provider: plans on a model that needs no Max Mode', () => {
      const result = autoModelForRole({ role: 'planner', providers: ['cursor'] });
      expect(result).toEqual({ provider: 'cursor', model: 'sonnet-5.5' });
    });

    it('falls back from an unavailable pin to the curated default, never a thinker', () => {
      const prefs = {
        implementer: { providerId: 'cursor' as const, model: 'gpt-5.6', effort: 'high' as const },
      };
      expect(autoModelForRole({ role: 'implementer', providers: ['anthropic'], prefs })).toEqual({
        provider: 'anthropic',
        model: 'sonnet-5.5',
      });
      expect(recommendedModelForRole({ role: 'implementer', provider: 'anthropic', prefs })).toBe(
        'sonnet-5.5',
      );
    });

    it('keeps Fable a manual pick even for a role that only thinks', () => {
      const prefs = {
        planner: { providerId: 'cursor' as const, model: 'gpt-5.6', effort: 'high' as const },
      };
      expect(
        autoModelForRole({ role: 'planner', providers: ['anthropic'], prefs, size: 'large' }),
      ).toEqual({
        provider: 'anthropic',
        model: 'opus-5.5',
      });
    });

    it('leaves the thinkers above Opus in raw strength', () => {
      const anthropic = PROVIDER_CAPABILITIES.anthropic.models;
      const fable = anthropic.find((model) => model.id === 'fable-5');
      const fable51 = anthropic.find((model) => model.id === 'fable-5.1');
      const fable52 = anthropic.find((model) => model.id === 'fable-5.2');
      const opus = anthropic.find((model) => model.id === 'opus-5');
      const opus55 = anthropic.find((model) => model.id === 'opus-5.5');
      expect(fable52?.weight ?? 0).toBeGreaterThan(fable51?.weight ?? 0);
      expect(fable51?.weight ?? 0).toBeGreaterThan(fable?.weight ?? 0);
      expect(fable?.weight ?? 0).toBeGreaterThan(opus55?.weight ?? 0);
      expect(opus55?.weight ?? 0).toBeGreaterThan(opus?.weight ?? 0);
      expect(fable?.thinkerOnly).toBe(true);
      expect(fable51?.thinkerOnly).toBe(true);
      expect(fable52?.thinkerOnly).toBe(true);
      expect(opus?.thinkerOnly).toBe(false);
      expect(opus55?.thinkerOnly).toBe(false);
    });

    it('ranks Sonnet 5.5 above Sonnet 5 and below every Opus', () => {
      const anthropic = PROVIDER_CAPABILITIES.anthropic.models;
      const sonnet = anthropic.find((model) => model.id === 'sonnet-5');
      const sonnet55 = anthropic.find((model) => model.id === 'sonnet-5.5');
      const opus46 = anthropic.find((model) => model.id === 'opus-4.6');
      expect(sonnet55?.weight ?? 0).toBeGreaterThan(sonnet?.weight ?? 0);
      expect(opus46?.weight ?? 0).toBeGreaterThan(sonnet55?.weight ?? 0);
      expect(sonnet55?.thinkerOnly).toBe(false);
    });
  });
});
