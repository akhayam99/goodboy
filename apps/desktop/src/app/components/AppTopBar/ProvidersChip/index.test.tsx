// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  brandId,
  type IsoDateTime,
  type ProviderConnectionState,
  type ProviderId,
  type ProviderLimits,
} from '@goodboy/types';
import type { ProviderDisplayInfo } from '../../../../features/providers/providers';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import {
  runningState,
  seedColumn,
  sessionOf,
} from '../../../../features/workspace/testing/sessionColumn';
import { NowChip } from '../NowChip';
import { ProvidersChip } from './index';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

type RowParams = {
  readonly id: ProviderId;
  readonly connection?: ProviderConnectionState;
};

const providerRow = ({ id, connection = 'connected' }: RowParams): ProviderDisplayInfo => ({
  id,
  binary: id,
  capabilities: { models: [] },
  connection,
  version: '1.0.0',
  identity: null,
  label: id,
  error: null,
  docsUrl: '',
});

type LimitsParams = {
  readonly providerId: ProviderId;
  readonly fiveHour: number;
  readonly weekly?: number;
};

const inAnHour = (): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(Date.now() + 3_600_000).toISOString() });

const limitsOf = ({ providerId, fiveHour, weekly }: LimitsParams): ProviderLimits => ({
  providerId,
  plan: 'Max',
  status: 'ok',
  windows: [
    {
      kind: 'fiveHour',
      model: null,
      status: fiveHour >= 1 ? 'reached' : 'ok',
      usedFraction: fiveHour,
      resetsAt: inAnHour(),
    },
    ...(weekly === undefined
      ? []
      : [
          {
            kind: 'weekly' as const,
            model: null,
            status: weekly >= 1 ? ('reached' as const) : ('ok' as const),
            usedFraction: weekly,
            resetsAt: inAnHour(),
          },
        ]),
  ],
  observedAt: brandId<IsoDateTime>({ value: new Date().toISOString() }),
});

const seedProviders = ({
  ids,
  limits = {},
}: {
  readonly ids: ReadonlyArray<ProviderId>;
  readonly limits?: Partial<Record<ProviderId, ProviderLimits>>;
}) => {
  useAppStore.setState({
    providers: ids.map((id) => providerRow({ id })),
    providerLimits: limits,
  });
};

const ALL: ReadonlyArray<ProviderId> = [
  'anthropic',
  'codex',
  'cursor',
  'copilot',
  'opencode',
  'custom',
];

const ringOf = ({ container, id }: { readonly container: HTMLElement; readonly id: string }) =>
  container.querySelector(`[data-usage-gauge="${id}"]`);

const open = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Providers' }));
  });
  return screen.getByRole('dialog', { name: 'Providers' });
};

describe('ProvidersChip', () => {
  it('draws one ring for every connected provider, the ones that share no usage included', () => {
    seedProviders({
      ids: ALL,
      limits: { anthropic: limitsOf({ providerId: 'anthropic', fiveHour: 0.4 }) },
    });
    const { container } = render(<ProvidersChip />);

    const rings = [...container.querySelectorAll('[data-usage-gauge]')];
    expect(rings.map((ring) => ring.getAttribute('data-usage-gauge'))).toEqual([
      'anthropic',
      'codex',
      'cursor',
      'copilot',
      'opencode',
      'custom',
    ]);
  });

  it('writes no text in the bar: only the logos and their rings', () => {
    seedProviders({
      ids: ['anthropic', 'cursor'],
      limits: { anthropic: limitsOf({ providerId: 'anthropic', fiveHour: 0.4 }) },
    });
    render(<ProvidersChip />);

    const bar = screen.getByRole('button', { name: 'Providers' });
    expect(bar.textContent).toBe('');
  });

  it("draws a neutral ring that says Doesn't share usage for a provider with no data", () => {
    seedProviders({ ids: ALL });
    const { container } = render(<ProvidersChip />);

    for (const id of ['cursor', 'copilot', 'opencode']) {
      const ring = ringOf({ container, id });
      expect(ring?.getAttribute('data-usage-ring')).toBe('empty');
      expect(ring?.getAttribute('data-tone')).toBe('neutral');
      expect(ring?.querySelector('[data-usage-arc]')).toBeNull();
      expect(ring?.getAttribute('aria-label')).toMatch(/doesn't share usage$/);
    }
  });

  it('gives a provider without a logo an initial and a name', () => {
    seedProviders({ ids: ['custom', 'acp'] });
    const { container } = render(<ProvidersChip />);

    const custom = ringOf({ container, id: 'custom' });
    const acp = ringOf({ container, id: 'acp' });
    expect(custom?.getAttribute('aria-label')).toBe("OpenAI compatible, doesn't share usage");
    expect(custom?.textContent).toBe('O');
    expect(acp?.getAttribute('aria-label')).toBe("Agent Client Protocol, doesn't share usage");
    expect(acp?.textContent).toBe('A');
  });

  it('draws a full red ring for a provider that is out', () => {
    seedProviders({
      ids: ['anthropic', 'codex'],
      limits: {
        anthropic: limitsOf({ providerId: 'anthropic', fiveHour: 0.4 }),
        codex: limitsOf({ providerId: 'codex', fiveHour: 0.6, weekly: 1 }),
      },
    });
    const { container } = render(<ProvidersChip />);

    const out = ringOf({ container, id: 'codex' });
    expect(out?.getAttribute('data-tone')).toBe('danger');
    expect(out?.getAttribute('aria-label')).toMatch(/^Codex out until/);
    expect(out?.querySelector('[data-usage-arc]')?.getAttribute('stroke-dasharray')).toMatch(
      /^(\S+) \1$/,
    );
    expect(ringOf({ container, id: 'anthropic' })?.getAttribute('data-tone')).toBe('neutral');
  });

  it('refills a ring when its provider reports more use', () => {
    seedProviders({
      ids: ['anthropic'],
      limits: { anthropic: limitsOf({ providerId: 'anthropic', fiveHour: 0.4 }) },
    });
    render(<ProvidersChip />);
    screen.getByRole('img', { name: /^Claude 40% used/ });

    act(() => {
      seedProviders({
        ids: ['anthropic'],
        limits: { anthropic: limitsOf({ providerId: 'anthropic', fiveHour: 0.85 }) },
      });
    });

    screen.getByRole('img', { name: /^Claude 85% used/ });
  });

  it('caps the rings at six and counts the rest on the same button', () => {
    seedProviders({
      ids: ['anthropic', 'codex', 'gemini', 'cursor', 'copilot', 'opencode', 'openrouter'],
    });
    const { container } = render(<ProvidersChip />);

    expect(container.querySelectorAll('[data-usage-gauge]')).toHaveLength(6);
    expect(screen.getByRole('button', { name: 'Providers' }).textContent).toBe('+1');
  });

  it('lists only providers in its popover, each with its windows, percent and reset', async () => {
    seedProviders({
      ids: ALL,
      limits: {
        anthropic: limitsOf({ providerId: 'anthropic', fiveHour: 0.42, weekly: 0.85 }),
        codex: limitsOf({ providerId: 'codex', fiveHour: 0.61, weekly: 1 }),
      },
    });
    seedColumn({
      store: useAppStore,
      sessions: [sessionOf({ goal: 'Retry failed webhook deliveries', state: runningState() })],
      questions: [],
    });
    render(<ProvidersChip />);

    const panel = await open();

    const list = within(panel).getByRole('list', { name: 'Providers' });
    expect(within(list).getAllByRole('button')).toHaveLength(ALL.length);
    const claude = within(panel).getByRole('list', { name: 'Claude windows' });
    within(claude).getByText('42%');
    within(claude).getByText('85%');
    expect(within(claude).getAllByText(/^Resets /)).toHaveLength(2);
    expect(within(panel).getAllByText(/^Out until /)).toHaveLength(2);
    expect(within(panel).getAllByText("Doesn't share usage")).toHaveLength(4);
    for (const name of ['Running', 'Scripts', 'This Mac', 'Usage', 'Needs you']) {
      expect(within(panel).queryByRole('list', { name })).toBeNull();
    }
    expect(within(panel).queryByText('Retry failed webhook deliveries')).toBeNull();
    expect(within(panel).queryByText(/\bports?\b/i)).toBeNull();
  });

  it('opens the page of a provider from its row and closes', async () => {
    seedProviders({
      ids: ['anthropic'],
      limits: { anthropic: limitsOf({ providerId: 'anthropic', fiveHour: 0.85 }) },
    });
    render(<ProvidersChip />);

    const panel = await open();
    await act(async () => {
      fireEvent.click(within(panel).getByRole('button', { name: /Claude/ }));
    });

    expect(useAppStore.getState().appStudio).toMatchObject({ kind: 'connections' });
    expect(screen.queryByRole('dialog', { name: 'Providers' })).toBeNull();
  });

  it('opens Accounts from the header', async () => {
    seedProviders({ ids: ['cursor'] });
    render(<ProvidersChip />);

    const panel = await open();
    await act(async () => {
      fireEvent.click(within(panel).getByRole('button', { name: 'Open Accounts' }));
    });

    expect(useAppStore.getState().appStudio).toMatchObject({ kind: 'connections' });
  });

  it('offers to connect a provider when none is connected', async () => {
    useAppStore.setState({
      providers: [providerRow({ id: 'anthropic', connection: 'missing' })],
    });
    render(<ProvidersChip />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Connect a provider' }));
    });

    expect(useAppStore.getState().appStudio).toMatchObject({ kind: 'connections' });
  });

  it('draws nothing while the providers are still unknown', () => {
    useAppStore.setState({ providers: [], providerLimits: {} });
    const { container } = render(<ProvidersChip />);

    expect(container.querySelector('[data-usage-gauge]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Providers' })).toBeNull();
  });

  it('leaves the Now chip a plain count of running sessions beside the rings', () => {
    seedColumn({
      store: useAppStore,
      sessions: [sessionOf({ goal: 'Retry failed webhook deliveries', state: runningState() })],
      questions: [],
    });
    seedProviders({
      ids: ['anthropic', 'cursor'],
      limits: { anthropic: limitsOf({ providerId: 'anthropic', fiveHour: 0.93 }) },
    });
    render(
      <>
        <NowChip onOpenScript={vi.fn()} />
        <ProvidersChip />
      </>,
    );

    const now = screen.getByRole('button', { name: '1 session running' });
    expect(within(now).queryByRole('img')).toBeNull();
    expect(now.textContent).toContain('1');
  });
});
