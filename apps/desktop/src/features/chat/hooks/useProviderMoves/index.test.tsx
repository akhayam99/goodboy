// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { AutoDelegation } from '@goodboy/db';
import { brandId, type IsoDateTime, type ProviderRunId, type TurnEvent } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import {
  INITIAL_HEALTH,
  INITIAL_HEALTH_MAP,
} from '../../../../store/slices/providers/providerHealth';
import type { ExecutedAgentRouting } from '../../../../store/slices/turn/executedAgentRouting';
import { aDelegation, aView, FIXTURE_SESSION } from '../../../auto/testing/autoViewFixtures';
import { TranscriptCard } from '../../components/TranscriptCards';
import { encodeAuthRequiredMessage } from '../../turn';
import { reduceTranscript } from '../../utils/transcript-items';
import { useProviderMoves } from '.';

const AT = brandId<IsoDateTime>({ value: '2026-10-13T12:04:00.000Z' });
const FIRST = brandId<ProviderRunId>({ value: 'run-first' });
const SECOND = brandId<ProviderRunId>({ value: 'run-second' });
const RAW = 'Error: Authentication required. Run the login command and try again.';
const LINE = 'Cursor is signed out. Moved to GPT-5.6 Terra on Codex.';
const REFUSAL = 'Cursor refused this run';

const onCursor: ExecutedAgentRouting = {
  provider: 'cursor',
  model: 'sonnet-5.5',
  effort: null,
  route: null,
};
const onCodex: ExecutedAgentRouting = { ...onCursor, provider: 'codex', model: 'gpt-5.6-terra' };

const REFUSED_TRY: ReadonlyArray<TurnEvent> = [
  {
    kind: 'processes_stopped',
    runId: FIRST,
    stopped: [{ pid: 41, name: 'git', port: null }],
    at: AT,
  },
  {
    kind: 'error',
    runId: FIRST,
    message: encodeAuthRequiredMessage({ providerId: 'cursor', identity: null, detail: RAW }),
    retryable: true,
    at: AT,
  },
];

const MOVED = aDelegation({
  key: 'impl',
  role: 'implementer',
  state: 'running',
  routing: {
    provider: 'codex',
    model: 'gpt-5.6-terra',
    failovers: ['moved Implementer from Cursor to Codex: signed out'],
  },
});

const HELD = aDelegation({
  key: 'impl',
  role: 'implementer',
  state: 'running',
  routing: { provider: 'cursor', model: 'sonnet-5.5' },
});

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

type TranscriptProps = {
  readonly events: ReadonlyArray<TurnEvent>;
};

const Transcript = ({ events }: TranscriptProps) => {
  const items = useProviderMoves({
    sessionId: FIXTURE_SESSION,
    agentId: MOVED.childAgentId,
    items: reduceTranscript(events),
  });
  return items.map((item) => <TranscriptCard key={item.key} item={item} />);
};

type ShowParams = {
  readonly delegation?: AutoDelegation;
  readonly runs: ReadonlyArray<readonly [ProviderRunId, ExecutedAgentRouting]>;
  readonly events?: ReadonlyArray<TurnEvent>;
};

const show = ({ delegation = MOVED, runs, events = REFUSED_TRY }: ShowParams) => {
  useAppStore.setState({
    autoTreeViews: { [FIXTURE_SESSION]: [aView({ phase: 'waiting', delegations: [delegation] })] },
    agentRunHistory: { [delegation.childAgentId]: runs.map(([runId]) => runId) },
    runRouting: { [delegation.childAgentId]: Object.fromEntries(runs) },
    providerHealth: {
      ...INITIAL_HEALTH_MAP,
      cursor: { ...INITIAL_HEALTH, standing: 'signed_out' },
    },
  });
  render(<Transcript events={events} />);
};

describe('a provider that refused while the work moved on', () => {
  it('says the move in one line and keeps the raw error and the stopped process in the detail', () => {
    show({
      runs: [
        [FIRST, onCursor],
        [SECOND, onCodex],
      ],
    });

    expect(screen.queryByText(REFUSAL)).toBeNull();
    expect(screen.queryByText(/Stopped 1 process/)).toBeNull();
    expect(screen.queryByText(RAW)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: LINE }));

    expect(screen.getByText(RAW)).toBeDefined();
    expect(screen.getByText('Stopped 1 process this turn left running: git.')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDefined();
  });

  it('says the move before the next turn starts, from the recorded move', () => {
    show({ runs: [[FIRST, onCursor]] });

    expect(screen.getByRole('button', { name: LINE })).toBeDefined();
  });

  it('offers no sign in once the provider is signed in again', () => {
    show({
      runs: [
        [FIRST, onCursor],
        [SECOND, onCodex],
      ],
    });
    cleanup();
    useAppStore.setState({ providerHealth: INITIAL_HEALTH_MAP });
    render(<Transcript events={REFUSED_TRY} />);

    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
  });

  it('gives the reason of a limit without a sign in', () => {
    show({
      runs: [
        [FIRST, onCursor],
        [SECOND, onCodex],
      ],
      events: [{ kind: 'error', runId: FIRST, message: 'You hit your usage limit.', at: AT }],
    });

    expect(
      screen.getByText('Cursor is out of quota. Moved to GPT-5.6 Terra on Codex.'),
    ).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
  });

  it('keeps the refusal when nothing took over', () => {
    show({ delegation: HELD, runs: [[FIRST, onCursor]] });

    expect(screen.getByText(REFUSAL)).toBeDefined();
    expect(screen.getByRole('button', { name: 'Sign in again' })).toBeDefined();
  });

  it('keeps the refusal when the same provider refused the next try too', () => {
    show({
      delegation: HELD,
      runs: [
        [FIRST, onCursor],
        [SECOND, onCursor],
      ],
      events: [
        ...REFUSED_TRY,
        {
          kind: 'error',
          runId: SECOND,
          message: encodeAuthRequiredMessage({ providerId: 'cursor', identity: null }),
          at: AT,
        },
      ],
    });

    expect(screen.queryByTestId('transcript-provider-moved')).toBeNull();
    expect(screen.getAllByText(REFUSAL)).toHaveLength(2);
  });

  it('leaves an error of the work itself alone when a later turn ran elsewhere', () => {
    show({
      runs: [
        [FIRST, onCursor],
        [SECOND, onCodex],
      ],
      events: [{ kind: 'error', runId: FIRST, message: 'The build of ledger-core broke.', at: AT }],
    });

    expect(screen.queryByTestId('transcript-provider-moved')).toBeNull();
  });
});
