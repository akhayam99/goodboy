import { MODEL_CATALOGS } from '../catalogs';
import { describe, expect, it } from 'vitest';
import { AUTO_DEFAULTS } from './defaults';
import { modelForStep } from './modelForStep';
import { resolveAuto } from './resolveAuto';

describe('resolveAuto', () => {
  it('starts from the curated default of the workspace default provider', () => {
    expect(
      resolveAuto({ slot: { kind: 'role', id: 'implementer' }, defaultProvider: 'codex' }),
    ).toEqual({ provider: 'codex', model: 'gpt-6.2-sol', effort: 'medium', step: 'curated' });
  });

  it('runs GPT-6.1 Sol on a Codex CLI below 0.171.0', () => {
    expect(
      resolveAuto({
        slot: { kind: 'role', id: 'implementer' },
        defaultProvider: 'codex',
        cliVersions: { codex: '0.170.0' },
      }),
    ).toMatchObject({ model: 'gpt-6.1-sol', step: 'next-in-column' });
  });

  it('falls to the older Luna on a codex CLI below the Sol floor, GPT-5.6 Sol being legacy', () => {
    expect(
      resolveAuto({
        slot: { kind: 'role', id: 'implementer' },
        defaultProvider: 'codex',
        cliVersions: { codex: '0.155.0' },
      }),
    ).toEqual({
      provider: 'codex',
      model: 'gpt-5.6-luna',
      effort: 'medium',
      step: 'next-in-column',
    });
  });

  it('moves the Codex Luna jobs to GPT-6 Luna and keeps GPT-5.6 Luna below Codex 0.162.1', () => {
    expect(
      resolveAuto({ slot: { kind: 'task', id: 'summarizer' }, defaultProvider: 'codex' }),
    ).toEqual({ provider: 'codex', model: 'gpt-6-luna', effort: 'low', step: 'curated' });
    expect(
      resolveAuto({
        slot: { kind: 'task', id: 'summarizer' },
        defaultProvider: 'codex',
        cliVersions: { codex: '0.161.0' },
      }),
    ).toEqual({ provider: 'codex', model: 'gpt-5.6-luna', effort: 'low', step: 'next-in-column' });
  });

  it('lists the Codex Sol line newest first: 6.2, 6.1, then 6', () => {
    expect(AUTO_DEFAULTS.codex.implementer.map((choice) => choice.key)).toEqual([
      'gpt-6.2-sol',
      'gpt-6.1-sol',
      'gpt-6-sol',
    ]);
  });

  it('runs Claude roles on the newest Sonnet and keeps the older one for an old CLI', () => {
    expect(
      resolveAuto({ slot: { kind: 'role', id: 'implementer' }, defaultProvider: 'anthropic' }),
    ).toEqual({ provider: 'anthropic', model: 'sonnet-5.6', effort: 'medium', step: 'curated' });
    expect(
      resolveAuto({
        slot: { kind: 'role', id: 'implementer' },
        defaultProvider: 'anthropic',
        cliVersions: { anthropic: '2.1.282' },
      }),
    ).toEqual({
      provider: 'anthropic',
      model: 'sonnet-5',
      effort: 'medium',
      step: 'next-in-column',
    });
  });

  it('runs Scout on Haiku 5.5 and keeps Haiku 4.5 for a Claude CLI below 2.1.293', () => {
    expect(
      resolveAuto({ slot: { kind: 'role', id: 'scout' }, defaultProvider: 'anthropic' }),
    ).toEqual({ provider: 'anthropic', model: 'haiku-5.5', effort: 'medium', step: 'curated' });
    expect(
      resolveAuto({
        slot: { kind: 'role', id: 'scout' },
        defaultProvider: 'anthropic',
        cliVersions: { anthropic: '2.1.292' },
      }),
    ).toEqual({
      provider: 'anthropic',
      model: 'haiku-4.5',
      effort: 'medium',
      step: 'next-in-column',
    });
  });

  it('moves the summarizer to Haiku 5.5 on its own and back to Haiku 4.5 on an old CLI', () => {
    expect(
      resolveAuto({ slot: { kind: 'task', id: 'summarizer' }, defaultProvider: 'anthropic' })
        ?.model,
    ).toBe('haiku-5.5');
    expect(
      resolveAuto({
        slot: { kind: 'task', id: 'summarizer' },
        defaultProvider: 'anthropic',
        cliVersions: { anthropic: '2.1.292' },
      })?.model,
    ).toBe('haiku-4.5');
  });

  it('moves down the same column when the cli is too old for the first pick', () => {
    expect(
      modelForStep({
        slot: { kind: 'role', id: 'planner' },
        size: 'large',
        defaultProvider: 'anthropic',
        cliVersions: { anthropic: '2.1.200' },
      }),
    ).toEqual({
      provider: 'anthropic',
      model: 'opus-5',
      effort: 'high',
      rung: 'top',
      step: 'next-in-column',
    });
  });

  it('moves the size-less planner down the same column when the cli is too old for Sonnet 5.5', () => {
    expect(
      resolveAuto({
        slot: { kind: 'role', id: 'planner' },
        defaultProvider: 'anthropic',
        cliVersions: { anthropic: '2.1.282' },
      }),
    ).toEqual({ provider: 'anthropic', model: 'sonnet-5', effort: 'high', step: 'next-in-column' });
  });

  it('keeps the first pick when the cli is new enough', () => {
    expect(
      modelForStep({
        slot: { kind: 'role', id: 'planner' },
        size: 'large',
        defaultProvider: 'anthropic',
        cliVersions: { anthropic: '2.1.280' },
      })?.model,
    ).toBe('opus-5.5');
  });

  it('moves to the next provider in the fallback order when the default is not connected', () => {
    expect(
      resolveAuto({
        slot: { kind: 'task', id: 'summarizer' },
        defaultProvider: 'codex',
        fallbackOrder: ['codex', 'gemini', 'anthropic'],
        connected: ['anthropic', 'gemini'],
      }),
    ).toEqual({
      provider: 'gemini',
      model: 'gemini-4-hydrogen',
      effort: 'low',
      step: 'next-provider',
    });
  });

  it('leaves out a provider outside the fallback order', () => {
    expect(
      resolveAuto({
        slot: { kind: 'role', id: 'reviewer' },
        defaultProvider: 'codex',
        fallbackOrder: ['codex', 'cursor'],
        connected: ['anthropic', 'cursor'],
      })?.provider,
    ).toBe('cursor');
  });

  it('searches by cost tier on a provider with no curated column', () => {
    const pick = resolveAuto({
      slot: { kind: 'role', id: 'scout' },
      defaultProvider: 'opencode',
      connected: ['opencode'],
    });
    expect(pick?.provider).toBe('opencode');
    expect(pick?.step).toBe('cost-tier');
  });

  it('tries every curated provider before a cost tier search', () => {
    expect(
      resolveAuto({
        slot: { kind: 'role', id: 'implementer' },
        defaultProvider: 'codex',
        fallbackOrder: ['codex', 'opencode', 'gemini'],
        connected: ['opencode', 'gemini'],
      })?.provider,
    ).toBe('gemini');
  });

  it('says nothing when no provider is connected', () => {
    expect(
      resolveAuto({
        slot: { kind: 'role', id: 'scout' },
        defaultProvider: 'anthropic',
        connected: [],
      }),
    ).toBeNull();
  });

  it('skips a provider at its usage limit and says which one it skipped', () => {
    expect(
      resolveAuto({
        slot: { kind: 'role', id: 'implementer' },
        defaultProvider: 'anthropic',
        fallbackOrder: ['anthropic', 'codex', 'gemini'],
        connected: ['anthropic', 'codex'],
        atLimit: ['anthropic'],
      }),
    ).toEqual({
      provider: 'codex',
      model: 'gpt-6.2-sol',
      effort: 'medium',
      step: 'next-provider',
      skippedAtLimit: ['anthropic'],
    });
  });

  it('keeps the default when only a later provider is at its limit', () => {
    const pick = resolveAuto({
      slot: { kind: 'role', id: 'implementer' },
      defaultProvider: 'anthropic',
      fallbackOrder: ['anthropic', 'codex'],
      connected: ['anthropic', 'codex'],
      atLimit: ['codex'],
    });
    expect(pick?.provider).toBe('anthropic');
    expect(pick?.skippedAtLimit).toBeUndefined();
  });

  it('says nothing when every connected provider is at its limit', () => {
    expect(
      resolveAuto({
        slot: { kind: 'task', id: 'summarizer' },
        defaultProvider: 'codex',
        connected: ['codex'],
        atLimit: ['codex'],
      }),
    ).toBeNull();
  });

  it('writes a cursor thinking pick as the slug the cli runs', () => {
    expect(
      resolveAuto({ slot: { kind: 'role', id: 'reviewer' }, defaultProvider: 'cursor' })?.model,
    ).toBe('sonnet-5.5');
  });

  it('never proposes a hidden model for a role and moves to the next one of the line', () => {
    expect(
      resolveAuto({
        slot: { kind: 'role', id: 'implementer' },
        defaultProvider: 'anthropic',
        hidden: { anthropic: ['sonnet-5.6', 'sonnet-5.5'] },
      }),
    ).toEqual({
      provider: 'anthropic',
      model: 'sonnet-5',
      effort: 'medium',
      step: 'next-in-column',
    });
  });

  it('never picks a hidden summarizer model', () => {
    const pick = resolveAuto({
      slot: { kind: 'task', id: 'summarizer' },
      defaultProvider: 'anthropic',
      hidden: { anthropic: ['haiku-5.5', 'haiku-4.5'] },
    });

    expect(pick).not.toBeNull();
    expect(pick?.provider === 'anthropic' && pick.model.startsWith('haiku-')).toBe(false);
    expect(pick).not.toHaveProperty('keptHidden');
  });

  it('moves a hidden background task to the next allowed provider before a dearer model', () => {
    expect(
      resolveAuto({
        slot: { kind: 'task', id: 'summarizer' },
        defaultProvider: 'anthropic',
        connected: ['anthropic', 'gemini'],
        fallbackOrder: ['anthropic', 'gemini'],
        hidden: { anthropic: ['haiku-5.5', 'haiku-4.5'] },
      })?.provider,
    ).toBe('gemini');
  });

  it('falls back to the one visible model of the provider when every curated pick is hidden', () => {
    const hidden = {
      anthropic: MODEL_CATALOGS.anthropic
        .map((model) => model.key)
        .filter((key) => key !== 'opus-4.6'),
    };
    const pick = resolveAuto({
      slot: { kind: 'role', id: 'implementer' },
      defaultProvider: 'anthropic',
      hidden,
    });

    expect(pick).toEqual({
      provider: 'anthropic',
      model: 'opus-4.6',
      effort: null,
      step: 'cost-tier',
    });
  });

  it('never falls back to a visible model the installed cli is too old to run', () => {
    const everyModelButSonnet55 = {
      anthropic: MODEL_CATALOGS.anthropic
        .map((model) => model.key)
        .filter((key) => key !== 'sonnet-5.5'),
    };
    const slot = { kind: 'role', id: 'implementer' } as const;

    const oldCli = resolveAuto({
      slot,
      defaultProvider: 'anthropic',
      hidden: everyModelButSonnet55,
      cliVersions: { anthropic: '2.1.200' },
    });
    const newCli = resolveAuto({
      slot,
      defaultProvider: 'anthropic',
      hidden: everyModelButSonnet55,
      cliVersions: { anthropic: '2.1.290' },
    });

    expect(oldCli?.provider === 'anthropic' && oldCli.model === 'sonnet-5.5').toBe(false);
    expect(newCli).toMatchObject({ provider: 'anthropic', model: 'sonnet-5.5' });
  });

  it('never falls back to a Cursor model that only runs in Max Mode while Max Mode is off', () => {
    const everyModelButOpus5 = {
      cursor: MODEL_CATALOGS.cursor.map((model) => model.key).filter((key) => key !== 'opus-5'),
    };
    const slot = { kind: 'role', id: 'implementer' } as const;

    const maxModeOff = resolveAuto({
      slot,
      defaultProvider: 'cursor',
      hidden: everyModelButOpus5,
      isCursorMaxModeOn: false,
    });
    const maxModeOn = resolveAuto({
      slot,
      defaultProvider: 'cursor',
      hidden: everyModelButOpus5,
      isCursorMaxModeOn: true,
    });

    expect(maxModeOff?.model).not.toBe('opus-5');
    expect(maxModeOn).toEqual({
      provider: 'cursor',
      model: 'opus-5',
      effort: null,
      step: 'cost-tier',
    });
  });

  it('moves a background task to a visible model of the same cost tier', () => {
    expect(
      resolveAuto({
        slot: { kind: 'task', id: 'summarizer' },
        defaultProvider: 'anthropic',
        hidden: { anthropic: ['haiku-5.5'] },
      }),
    ).toEqual({
      provider: 'anthropic',
      model: 'haiku-4.5',
      effort: 'low',
      step: 'next-in-column',
    });
  });

  it('runs the Gemini summarizer on Hydrogen and lists no older Gemini line behind it', () => {
    expect(
      resolveAuto({ slot: { kind: 'task', id: 'summarizer' }, defaultProvider: 'gemini' }),
    ).toEqual({ provider: 'gemini', model: 'gemini-4-hydrogen', effort: 'low', step: 'curated' });
    expect(AUTO_DEFAULTS.gemini.summarizer.map((choice) => choice.key)).toEqual([
      'gemini-4-hydrogen',
    ]);
  });

  it('skips a hidden model on a provider without a curated column', () => {
    const visible = resolveAuto({
      slot: { kind: 'role', id: 'implementer' },
      defaultProvider: 'openrouter',
    });
    expect(visible).not.toBeNull();
    const hidden = resolveAuto({
      slot: { kind: 'role', id: 'implementer' },
      defaultProvider: 'openrouter',
      hidden: { openrouter: [visible?.model ?? ''] },
    });
    expect(hidden?.model).not.toBe(visible?.model);
  });
});
