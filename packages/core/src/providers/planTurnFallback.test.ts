import { describe, expect, it } from 'vitest';
import type { ProviderId } from '@goodboy/types';
import { MODEL_CATALOGS } from './catalogs';
import { planTurnFallback, type TurnFailureKind, type TurnFallbackPlan } from './planTurnFallback';

const CONNECTED: ReadonlyArray<ProviderId> = ['anthropic', 'codex'];

type Row = {
  readonly name: string;
  readonly failure: TurnFailureKind;
  readonly provider: ProviderId;
  readonly model: string;
  readonly attempt: number;
  readonly connectedProviders: ReadonlyArray<ProviderId>;
  readonly wantsThinker?: boolean;
  readonly cliVersions?: Partial<Record<ProviderId, string | null>>;
  readonly coolingDownProviders?: ReadonlyArray<ProviderId>;
  readonly enabledProviders?: ReadonlyArray<ProviderId> | null;
  readonly expected: TurnFallbackPlan | null;
};

const ROWS: ReadonlyArray<Row> = [
  {
    name: 'authentication leaves the broken provider for the next connected one',
    failure: 'authentication',
    provider: 'anthropic',
    model: 'opus-5',
    attempt: 0,
    connectedProviders: CONNECTED,
    expected: { provider: 'codex', model: 'gpt-6' },
  },
  {
    name: 'authentication gives up when no other provider is connected',
    failure: 'authentication',
    provider: 'anthropic',
    model: 'opus-5',
    attempt: 0,
    connectedProviders: ['anthropic'],
    expected: null,
  },
  {
    name: 'rate limit drops to a cheaper sibling on the same provider',
    failure: 'rate_limit',
    provider: 'anthropic',
    model: 'opus-5',
    attempt: 0,
    connectedProviders: CONNECTED,
    expected: { provider: 'anthropic', model: 'sonnet-5.6' },
  },
  {
    name: 'rate limit on the older Haiku moves to the newer cheap sibling first',
    failure: 'rate_limit',
    provider: 'anthropic',
    model: 'haiku-4.5',
    attempt: 0,
    connectedProviders: CONNECTED,
    expected: { provider: 'anthropic', model: 'haiku-5.5' },
  },
  {
    name: 'rate limit on the second attempt crosses to another provider',
    failure: 'rate_limit',
    provider: 'anthropic',
    model: 'opus-5',
    attempt: 1,
    connectedProviders: CONNECTED,
    expected: { provider: 'codex', model: 'gpt-6' },
  },
  {
    name: 'an account usage limit crosses to another provider on the first attempt',
    failure: 'usage_limit',
    provider: 'anthropic',
    model: 'opus-5',
    attempt: 0,
    connectedProviders: CONNECTED,
    expected: { provider: 'codex', model: 'gpt-6' },
  },
  {
    name: 'an account usage limit gives up when no other provider is connected',
    failure: 'usage_limit',
    provider: 'anthropic',
    model: 'opus-5',
    attempt: 0,
    connectedProviders: ['anthropic'],
    expected: null,
  },
  {
    name: 'unreachable retries the same provider and model once',
    failure: 'unreachable',
    provider: 'anthropic',
    model: 'opus-5',
    attempt: 0,
    connectedProviders: CONNECTED,
    expected: { provider: 'anthropic', model: 'opus-5' },
  },
  {
    name: 'unreachable moves to another provider on the second attempt',
    failure: 'unreachable',
    provider: 'anthropic',
    model: 'opus-5',
    attempt: 1,
    connectedProviders: CONNECTED,
    expected: { provider: 'codex', model: 'gpt-6' },
  },
  {
    name: 'model not available swaps to the nearest sibling an implementer may run',
    failure: 'model_not_available',
    provider: 'anthropic',
    model: 'opus-5',
    attempt: 0,
    connectedProviders: CONNECTED,
    expected: { provider: 'anthropic', model: 'opus-5.5' },
  },
  {
    name: 'a model the installed cli cannot run falls back to the nearest sibling it can',
    failure: 'cli_too_old',
    provider: 'anthropic',
    model: 'opus-5.5',
    attempt: 0,
    connectedProviders: CONNECTED,
    cliVersions: { anthropic: '2.1.250' },
    expected: { provider: 'anthropic', model: 'opus-5' },
  },
  {
    name: 'model not available falls back from Astra to Sol on the same provider',
    failure: 'model_not_available',
    provider: 'codex',
    model: 'gpt-6',
    attempt: 0,
    connectedProviders: CONNECTED,
    expected: { provider: 'codex', model: 'gpt-5.6-sol' },
  },
  {
    name: 'model not available crosses providers on the second attempt',
    failure: 'model_not_available',
    provider: 'codex',
    model: 'gpt-5.6',
    attempt: 1,
    connectedProviders: ['codex', 'gemini'],
    expected: { provider: 'gemini', model: 'gemini-4-neon' },
  },
  {
    name: 'an unclassified failure never retries',
    failure: 'other',
    provider: 'anthropic',
    model: 'opus-5',
    attempt: 0,
    connectedProviders: CONNECTED,
    expected: null,
  },
  {
    name: 'the attempt cap stops the second retry',
    failure: 'rate_limit',
    provider: 'anthropic',
    model: 'opus-5',
    attempt: 2,
    connectedProviders: CONNECTED,
    expected: null,
  },
  {
    name: 'an unknown failed model is treated as mid tier',
    failure: 'authentication',
    provider: 'anthropic',
    model: 'not-a-catalog-key',
    attempt: 0,
    connectedProviders: CONNECTED,
    expected: { provider: 'codex', model: 'gpt-6.1-sol' },
  },
  {
    name: 'an account usage limit on Astra lands on the strongest anthropic implementer',
    failure: 'usage_limit',
    provider: 'codex',
    model: 'gpt-6',
    attempt: 0,
    connectedProviders: ['codex', 'anthropic'],
    expected: { provider: 'anthropic', model: 'opus-5.6' },
  },
  {
    name: 'an account usage limit on Astra lands on the top thinker for a planner',
    failure: 'usage_limit',
    provider: 'codex',
    model: 'gpt-6',
    attempt: 0,
    connectedProviders: ['codex', 'anthropic'],
    wantsThinker: true,
    expected: { provider: 'anthropic', model: 'fable-5.2' },
  },
  {
    name: 'a usage limit on Gemini Pro lands on the strongest anthropic mid model',
    failure: 'usage_limit',
    provider: 'gemini',
    model: 'gemini-3.1-pro',
    attempt: 0,
    connectedProviders: ['gemini', 'anthropic'],
    expected: { provider: 'anthropic', model: 'sonnet-5.6' },
  },
  {
    name: 'a cooling provider is skipped for the next one in the pool',
    failure: 'usage_limit',
    provider: 'codex',
    model: 'gpt-6',
    attempt: 0,
    connectedProviders: ['codex', 'gemini', 'anthropic'],
    coolingDownProviders: ['gemini'],
    expected: { provider: 'anthropic', model: 'opus-5.6' },
  },
  {
    name: 'a provider outside the workspace pool never takes the turn',
    failure: 'usage_limit',
    provider: 'codex',
    model: 'gpt-6',
    attempt: 0,
    connectedProviders: ['codex', 'gemini', 'anthropic'],
    enabledProviders: ['codex', 'gemini'],
    expected: { provider: 'gemini', model: 'gemini-4-neon' },
  },
  {
    name: 'an empty workspace pool leaves every connected provider eligible',
    failure: 'usage_limit',
    provider: 'codex',
    model: 'gpt-6',
    attempt: 0,
    connectedProviders: ['codex', 'gemini', 'anthropic'],
    enabledProviders: [],
    expected: { provider: 'gemini', model: 'gemini-4-neon' },
  },
  {
    name: 'the pool order stays the user order even when a later provider is stronger',
    failure: 'usage_limit',
    provider: 'codex',
    model: 'gpt-6',
    attempt: 0,
    connectedProviders: ['codex', 'gemini', 'anthropic'],
    expected: { provider: 'gemini', model: 'gemini-4-neon' },
  },
];

describe('planTurnFallback', () => {
  it.each(ROWS)(
    '$name',
    ({
      name: _name,
      expected,
      wantsThinker,
      coolingDownProviders,
      enabledProviders,
      ...params
    }) => {
      expect(
        planTurnFallback({
          ...params,
          wantsThinker: wantsThinker === true,
          coolingDownProviders: coolingDownProviders ?? [],
          enabledProviders: enabledProviders ?? null,
        }),
      ).toEqual(expected);
    },
  );

  it('prefers the role fallback over the heuristic on the first attempt', () => {
    expect(
      planTurnFallback({
        failure: 'rate_limit',
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: CONNECTED,
        preferred: { provider: 'codex', model: 'gpt-5.6-luna' },
      }),
    ).toEqual({ provider: 'codex', model: 'gpt-5.6-luna' });
  });

  it('prefers the role fallback for every classified failure, including unreachable', () => {
    const failures: ReadonlyArray<TurnFailureKind> = [
      'authentication',
      'rate_limit',
      'model_not_available',
      'cli_too_old',
      'unreachable',
    ];
    const plans = failures.map((failure) =>
      planTurnFallback({
        failure,
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: CONNECTED,
        preferred: { provider: 'codex', model: 'gpt-5.6-terra' },
      }),
    );

    expect(plans).toEqual(failures.map(() => ({ provider: 'codex', model: 'gpt-5.6-terra' })));
  });

  it('leaves the heuristic in charge once the role fallback has been tried', () => {
    expect(
      planTurnFallback({
        failure: 'rate_limit',
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 1,
        wantsThinker: false,
        connectedProviders: CONNECTED,
        preferred: { provider: 'codex', model: 'gpt-5.6-luna' },
      }),
    ).toEqual({ provider: 'codex', model: 'gpt-6' });
  });

  it('degrades to the heuristic when the role fallback provider is not connected', () => {
    expect(
      planTurnFallback({
        failure: 'rate_limit',
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: ['anthropic', 'codex'],
        preferred: { provider: 'gemini', model: 'gemini-3.1-pro' },
      }),
    ).toEqual({ provider: 'anthropic', model: 'sonnet-5.6' });
  });

  it('degrades to the heuristic when the role fallback model is not in the catalogue', () => {
    expect(
      planTurnFallback({
        failure: 'rate_limit',
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: CONNECTED,
        preferred: { provider: 'codex', model: 'gpt-99' },
      }),
    ).toEqual({ provider: 'anthropic', model: 'sonnet-5.6' });
  });

  it('degrades to the heuristic when the role fallback is the pair that just failed', () => {
    expect(
      planTurnFallback({
        failure: 'rate_limit',
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: CONNECTED,
        preferred: { provider: 'anthropic', model: 'opus-5' },
      }),
    ).toEqual({ provider: 'anthropic', model: 'sonnet-5.6' });
  });

  it('never drops an account usage limit onto a cheaper model of the same provider', () => {
    expect(
      planTurnFallback({
        failure: 'usage_limit',
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: CONNECTED,
        preferred: { provider: 'anthropic', model: 'haiku-4.5' },
      }),
    ).toEqual({ provider: 'codex', model: 'gpt-6' });
  });

  it('keeps a role fallback on another provider for an account usage limit', () => {
    expect(
      planTurnFallback({
        failure: 'usage_limit',
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: CONNECTED,
        preferred: { provider: 'codex', model: 'gpt-5.6-luna' },
      }),
    ).toEqual({ provider: 'codex', model: 'gpt-5.6-luna' });
  });

  it('never returns a role fallback for an unclassified failure', () => {
    expect(
      planTurnFallback({
        failure: 'other',
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: CONNECTED,
        preferred: { provider: 'codex', model: 'gpt-5.6' },
      }),
    ).toBeNull();
  });

  it('moves to another provider when one cannot hold Read only', () => {
    const plan = planTurnFallback({
      failure: 'read_only_unheld',
      provider: 'opencode',
      model: 'opencode/big-pickle',
      connectedProviders: ['opencode', 'anthropic'],
      attempt: 0,
      wantsThinker: false,
    });
    expect(plan?.provider).toBe('anthropic');
  });

  it('never returns a role fallback past the attempt cap', () => {
    expect(
      planTurnFallback({
        failure: 'rate_limit',
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 2,
        wantsThinker: false,
        connectedProviders: CONNECTED,
        preferred: { provider: 'codex', model: 'gpt-5.6' },
      }),
    ).toBeNull();
  });

  it('retries on a role fallback the heuristic could not reach at all', () => {
    expect(
      planTurnFallback({
        failure: 'authentication',
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: ['anthropic'],
        preferred: { provider: 'anthropic', model: 'haiku-4.5' },
      }),
    ).toEqual({ provider: 'anthropic', model: 'haiku-4.5' });
  });

  it('refuses a role fallback on a provider that is cooling down', () => {
    expect(
      planTurnFallback({
        failure: 'usage_limit',
        provider: 'codex',
        model: 'gpt-6',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: ['codex', 'anthropic', 'gemini'],
        coolingDownProviders: ['anthropic'],
        preferred: { provider: 'anthropic', model: 'opus-5' },
      }),
    ).toEqual({ provider: 'gemini', model: 'gemini-4-neon' });
  });

  it('refuses a role fallback on a provider outside the session pool', () => {
    expect(
      planTurnFallback({
        failure: 'rate_limit',
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: ['anthropic', 'codex', 'gemini'],
        enabledProviders: ['anthropic', 'codex'],
        preferred: { provider: 'gemini', model: 'gemini-3.1-pro' },
      }),
    ).toEqual({ provider: 'anthropic', model: 'sonnet-5.6' });
  });

  it('keeps a same-provider role fallback while another provider cools down', () => {
    expect(
      planTurnFallback({
        failure: 'rate_limit',
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: CONNECTED,
        coolingDownProviders: ['codex'],
        preferred: { provider: 'anthropic', model: 'haiku-4.5' },
      }),
    ).toEqual({ provider: 'anthropic', model: 'haiku-4.5' });
  });

  it('keeps a role fallback on a connected provider when the session pool is empty', () => {
    expect(
      planTurnFallback({
        failure: 'rate_limit',
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: CONNECTED,
        enabledProviders: [],
        preferred: { provider: 'codex', model: 'gpt-5.6-luna' },
      }),
    ).toEqual({ provider: 'codex', model: 'gpt-5.6-luna' });
  });

  it('never proposes the failed pair again outside the unreachable first retry', () => {
    const failures: ReadonlyArray<TurnFailureKind> = [
      'authentication',
      'rate_limit',
      'model_not_available',
      'cli_too_old',
    ];
    const plans = failures.flatMap((failure) =>
      [0, 1].map((attempt) =>
        planTurnFallback({
          failure,
          provider: 'anthropic',
          model: 'opus-5',
          attempt,
          wantsThinker: false,
          connectedProviders: CONNECTED,
        }),
      ),
    );

    expect(plans).not.toContainEqual({ provider: 'anthropic', model: 'opus-5' });
  });
});

describe('planTurnFallback, ids that carry combo axes', () => {
  it('honours a role fallback configured with a cursor combo slug', () => {
    expect(
      planTurnFallback({
        failure: 'rate_limit',
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: ['anthropic', 'cursor'],
        preferred: { provider: 'cursor', model: 'composer-2.5-fast' },
      }),
    ).toEqual({ provider: 'cursor', model: 'composer-2.5-fast' });
  });

  it('still ignores a role fallback naming a model no provider offers', () => {
    expect(
      planTurnFallback({
        failure: 'rate_limit',
        provider: 'anthropic',
        model: 'opus-5',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: ['anthropic', 'cursor'],
        preferred: { provider: 'cursor', model: 'not-a-model' },
      }),
    ).not.toEqual({ provider: 'cursor', model: 'not-a-model' });
  });

  it('still refuses a role fallback that names the model that just failed', () => {
    expect(
      planTurnFallback({
        failure: 'rate_limit',
        provider: 'cursor',
        model: 'composer-2.5',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: ['cursor', 'anthropic'],
        preferred: { provider: 'cursor', model: 'composer-2.5' },
      }),
    ).not.toEqual({ provider: 'cursor', model: 'composer-2.5' });
  });

  it('repeats the executed combo when the provider is unreachable', () => {
    expect(
      planTurnFallback({
        failure: 'unreachable',
        provider: 'cursor',
        model: 'composer-2.5-fast',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: ['cursor', 'anthropic'],
      }),
    ).toEqual({ provider: 'cursor', model: 'composer-2.5-fast' });
  });

  it('keeps the tier and weight of the failed model when the id carries a combo', () => {
    expect(
      planTurnFallback({
        failure: 'unreachable',
        provider: 'cursor',
        model: 'composer-2.5-fast',
        attempt: 1,
        wantsThinker: false,
        connectedProviders: ['cursor', 'anthropic'],
      }),
    ).toEqual(
      planTurnFallback({
        failure: 'unreachable',
        provider: 'cursor',
        model: 'composer-2.5',
        attempt: 1,
        wantsThinker: false,
        connectedProviders: ['cursor', 'anthropic'],
      }),
    );
  });

  it('excludes the failed model even when the id carries a combo', () => {
    const plan = planTurnFallback({
      failure: 'model_not_available',
      provider: 'cursor',
      model: 'composer-2.5-fast',
      attempt: 0,
      wantsThinker: false,
      connectedProviders: ['cursor'],
    });

    expect(plan?.model).not.toBe('composer-2.5');
  });

  it('never retries on a sibling the installed CLI cannot run', () => {
    const plan = planTurnFallback({
      failure: 'model_not_available',
      provider: 'codex',
      model: 'gpt-6.1-terra',
      attempt: 0,
      wantsThinker: false,
      connectedProviders: ['codex'],
      cliVersions: { codex: '0.159.0' },
    });

    expect(plan?.provider).toBe('codex');
    expect(['gpt-6.1-terra', 'gpt-6.1-sol', 'gpt-6-sol', 'gpt-6.2-sol']).not.toContain(plan?.model);
  });

  it('drops a role fallback the installed CLI cannot run', () => {
    const plan = planTurnFallback({
      failure: 'model_not_available',
      provider: 'codex',
      model: 'gpt-6.1-terra',
      attempt: 0,
      wantsThinker: false,
      connectedProviders: ['codex'],
      cliVersions: { codex: '0.159.0' },
      preferred: { provider: 'codex', model: 'gpt-6.1-sol' },
    });

    expect(plan?.model).not.toBe('gpt-6.1-sol');
  });

  it('skips a role fallback the account was refused, even on the first attempt', () => {
    const plan = planTurnFallback({
      failure: 'model_not_available',
      provider: 'codex',
      model: 'gpt-6.2-sol',
      attempt: 0,
      wantsThinker: false,
      connectedProviders: ['codex'],
      preferred: { provider: 'codex', model: 'gpt-6.1-sol' },
      refused: { codex: ['gpt-6.1-sol'] },
    });

    expect(plan?.model).not.toBe('gpt-6.1-sol');
  });

  it('keeps a role fallback the user only hid from the picker', () => {
    expect(
      planTurnFallback({
        failure: 'model_not_available',
        provider: 'codex',
        model: 'gpt-6.2-sol',
        attempt: 0,
        wantsThinker: false,
        connectedProviders: ['codex'],
        preferred: { provider: 'codex', model: 'gpt-6.1-sol' },
        hidden: { codex: ['gpt-6.1-sol'] },
      }),
    ).toEqual({ provider: 'codex', model: 'gpt-6.1-sol' });
  });

  it('lands on a cheap model when every costlier sibling is blocked', () => {
    const catalog = MODEL_CATALOGS.codex;
    const blocked = catalog.filter((model) => model.tier !== 'cheap').map((model) => model.key);
    const plan = planTurnFallback({
      failure: 'model_not_available',
      provider: 'codex',
      model: 'gpt-6.2-sol',
      attempt: 0,
      wantsThinker: false,
      connectedProviders: ['codex'],
      hidden: { codex: blocked },
    });

    expect(catalog.find((model) => model.key === plan?.model)?.tier).toBe('cheap');
  });
});
