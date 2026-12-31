// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId } from '@goodboy/types';
import type {
  IsoDateTime,
  ProviderConnectionState,
  ProviderId,
  ProviderLimits,
} from '@goodboy/types';
import type { IntegrationKeyCheck } from '../../../store/slices/integrations/state';
import { INITIAL_EVIDENCE, INITIAL_HEALTH } from '../../../store/slices/providers/providerHealth';
import type { ProviderDisplayInfo } from '../../providers/providers';
import { connectionStateOf } from './connectionStateOf';

const NOW = Date.UTC(2026, 10, 15, 12, 0);

type ProviderParams = {
  readonly id?: ProviderId;
  readonly connection: ProviderConnectionState;
  readonly extra?: Partial<ProviderDisplayInfo>;
};

const aProvider = ({ id = 'anthropic', connection, extra = {} }: ProviderParams) => ({
  id,
  binary: 'claude',
  capabilities: { models: [] },
  connection,
  version: '99.0.0',
  identity: 'mara.quint@harborline.dev',
  label: 'Claude',
  error: null,
  docsUrl: '',
  ...extra,
});

type IsoParams = {
  readonly hours: number;
};

const isoAt = ({ hours }: IsoParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(Date.UTC(2026, 10, 15, hours, 0)).toISOString() });

type LimitsParams = {
  readonly usedFraction: number;
};

const limitsAt = ({ usedFraction }: LimitsParams): ProviderLimits => ({
  providerId: 'anthropic',
  plan: 'max',
  status: usedFraction >= 1 ? 'reached' : 'warning',
  windows: [
    {
      kind: 'fiveHour',
      model: null,
      status: usedFraction >= 1 ? 'reached' : 'warning',
      usedFraction,
      resetsAt: isoAt({ hours: 17 }),
    },
  ],
  observedAt: isoAt({ hours: 11 }),
});

type ToolParams = {
  readonly isConnected: boolean;
  readonly hasKey?: boolean;
  readonly keyCheck: IntegrationKeyCheck | null;
};

type StateParams = ProviderParams & {
  readonly limits?: ProviderLimits;
};

const providerState = ({ limits, ...params }: StateParams) =>
  connectionStateOf({
    subject: {
      kind: 'provider',
      provider: aProvider(params),
      state: {
        cliRequirements: [],
        ...(limits !== undefined && { providerLimits: { anthropic: limits } }),
      },
      nowMs: NOW,
    },
  });

describe('connectionStateOf, a provider', () => {
  it('says Works, quiet, for a connected CLI', () => {
    expect(providerState({ connection: 'connected' })).toMatchObject({
      word: 'Works',
      tone: null,
      setupVerb: null,
    });
  });

  it('does not say Works for a connected CLI that a run marked down', () => {
    const state = connectionStateOf({
      subject: {
        kind: 'provider',
        provider: aProvider({ connection: 'connected' }),
        state: {
          cliRequirements: [],
          providerAvailability: {
            anthropic: { state: 'down', checkedAt: NOW, nextCheckAt: NOW, failure: null },
          },
        },
        nowMs: NOW,
      },
    });

    expect(state.word).not.toBe('Works');
    expect(state.tone).not.toBeNull();
  });

  it('says Key saved for a connected key provider', () => {
    expect(providerState({ id: 'openrouter', connection: 'connected' })).toMatchObject({
      word: 'Key saved',
      tone: null,
    });
  });

  it('asks to install a CLI that is missing', () => {
    expect(providerState({ connection: 'missing' })).toMatchObject({
      word: 'Not set up',
      setupVerb: 'Install CLI',
    });
  });

  it('asks to sign in to a CLI found but never signed in', () => {
    expect(providerState({ connection: 'installed_disconnected' })).toMatchObject({
      setupVerb: 'Sign in',
    });
  });

  it('asks for a key from a key provider that has none', () => {
    expect(providerState({ id: 'moonshot', connection: 'missing' })).toMatchObject({
      setupVerb: 'Add a key',
    });
    expect(providerState({ id: 'moonshot', connection: 'installed_disconnected' })).toMatchObject({
      setupVerb: 'Add a key',
    });
  });

  it('keeps a signed out CLI in the grid with a warning', () => {
    expect(
      providerState({ connection: 'installed_disconnected', extra: { standing: 'signed_out' } }),
    ).toMatchObject({ word: 'Signed out', tone: 'warning', setupVerb: null });
  });

  it('says Checking until the provider was read once', () => {
    expect(providerState({ connection: 'unknown', extra: { version: null } })).toMatchObject({
      word: 'Checking',
      isChecking: true,
      setupVerb: null,
    });
  });

  it.each([
    { version: null, error: 'timed out', errorKind: 'timeout' as const },
    { version: '99.0.0' },
  ])('says it could not check once a check ended with no answer: %o', (extra) => {
    expect(providerState({ connection: 'unknown', extra })).toMatchObject({
      word: "Can't check",
      isChecking: false,
      setupVerb: null,
    });
  });

  it('says Update needed when the CLI is too old for a model', () => {
    expect(providerState({ connection: 'connected', extra: { version: '0.0.1' } })).toMatchObject({
      word: 'Update needed',
      tone: 'warning',
    });
  });

  it('says Refused your runs while the breaker is open', () => {
    expect(
      providerState({ connection: 'connected', extra: { isBreakerOpen: true } }),
    ).toMatchObject({ word: 'Refused your runs', tone: 'warning' });
  });

  it("says Can't check, quiet, for a provider that stopped answering", () => {
    expect(
      providerState({ connection: 'connected', extra: { standing: 'cannot_check' } }),
    ).toMatchObject({ word: "Can't check", tone: null, wordTone: 'neutral' });
  });

  it('says Error in red with the reason for a failed probe', () => {
    expect(
      providerState({ connection: 'error', extra: { error: 'claude exited with 1' } }),
    ).toMatchObject({ word: 'Error', tone: 'danger', reason: 'claude exited with 1' });
  });

  it('says Not confirmed, quiet, until the server accepts a run', () => {
    const state = connectionStateOf({
      subject: {
        kind: 'provider',
        provider: aProvider({ connection: 'connected' }),
        state: {
          cliRequirements: [],
          providerHealth: {
            anthropic: {
              ...INITIAL_HEALTH,
              standing: 'connected',
              evidence: { ...INITIAL_EVIDENCE, serverAccepted: false },
            },
          },
        },
        nowMs: NOW,
      },
    });

    expect(state).toMatchObject({ word: 'Not confirmed', tone: null });
  });

  it('warns when a window is about to run out', () => {
    expect(
      providerState({ connection: 'connected', limits: limitsAt({ usedFraction: 0.85 }) }),
    ).toMatchObject({ word: 'About to run out', tone: 'warning' });
  });

  it('says until when the provider is out', () => {
    const state = providerState({ connection: 'connected', limits: limitsAt({ usedFraction: 1 }) });

    expect(state.word).toMatch(/^Out until /);
    expect(state).toMatchObject({ tone: 'warning', reason: 'Claude is out' });
  });
});

describe('connectionStateOf, a tool', () => {
  const toolState = ({ isConnected, hasKey = true, keyCheck }: ToolParams) =>
    connectionStateOf({
      subject: { kind: 'tool', isConnected, hasKey, keyCheck, endsAt: null, nowMs: NOW },
    });

  it('asks to connect a tool that is not connected', () => {
    expect(toolState({ isConnected: false, keyCheck: null })).toMatchObject({
      word: 'Not set up',
      setupVerb: 'Connect',
    });
  });

  it('says Checking until the first read of the key', () => {
    expect(toolState({ isConnected: true, keyCheck: null })).toMatchObject({
      word: 'Checking',
      isChecking: true,
    });
  });

  it('says Works, quiet, after a good check and for a tool without a key', () => {
    expect(
      toolState({ isConnected: true, keyCheck: { status: 'works', checkedAt: NOW } }),
    ).toMatchObject({ word: 'Works', tone: null, wordTone: 'success' });
    expect(toolState({ isConnected: true, hasKey: false, keyCheck: null })).toMatchObject({
      word: 'Works',
      tone: null,
    });
  });

  it('says Key missing in red when the keychain lost the key', () => {
    expect(
      toolState({ isConnected: true, keyCheck: { status: 'missing', checkedAt: NOW } }),
    ).toMatchObject({ word: 'Key missing', tone: 'danger', reason: 'Key missing on this Mac' });
  });
});
