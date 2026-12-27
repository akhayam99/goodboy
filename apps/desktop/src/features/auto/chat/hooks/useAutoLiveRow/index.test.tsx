// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { brandId, type IsoDateTime, type ProviderRunId, type TurnEvent } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import type { TranscriptInsertion } from '../../../../../shared/types/transcriptInsertion';
import { aDelegation, aView, FIXTURE_ROOT } from '../../../testing/autoViewFixtures';
import { useAutoLiveRow } from '.';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
});

const AGENT = anAgent({ id: FIXTURE_ROOT, status: 'running' });
const RUN = brandId<ProviderRunId>({ value: 'run-harborline' });
const AT = brandId<IsoDateTime>({ value: new Date().toISOString() });

const TOOL_START: TurnEvent = {
  kind: 'tool_call_start',
  runId: RUN,
  toolUseId: 'tool-1',
  toolName: 'Bash',
  input: { command: 'pnpm test' },
  at: AT,
};

type ViewParams = {
  readonly view: AutoTreeView;
};

const rowOf = ({ view }: ViewParams): TranscriptInsertion | null =>
  renderHook(() => useAutoLiveRow({ agent: AGENT, view })).result.current?.insertion ?? null;

type RowParams = {
  readonly row: TranscriptInsertion | null;
};

const textOf = ({ row }: RowParams): string => {
  if (row === null || typeof row.node === 'function') {
    return '';
  }
  return render(<>{row.node}</>).container.textContent ?? '';
};

describe('useAutoLiveRow', () => {
  it('lands at the end of the chat and says what the Lead decides', () => {
    const row = rowOf({ view: aView({ phase: 'deciding' }) });

    expect(row?.beforeMs).toBeNull();
    expect(textOf({ row })).toContain('Deciding what to do next');
  });

  it('says what the tool does while it runs', () => {
    act(() => {
      useAppStore.setState({
        agentTurnState: { [AGENT.id]: { kind: 'running', runId: RUN, startedAt: AT } },
        transcripts: { [AGENT.id]: [TOOL_START] },
      });
    });

    expect(textOf({ row: rowOf({ view: aView({ phase: 'deciding' }) }) })).toContain(
      'Running pnpm test',
    );
  });

  it('leaves the end of the chat to the rows of the agents at work', () => {
    const view = aView({
      phase: 'waiting',
      delegations: [aDelegation({ key: 'impl', role: 'implementer', state: 'running' })],
    });

    expect(textOf({ row: rowOf({ view }) })).toBe('');
  });

  it('goes away when the phase ends', () => {
    expect(textOf({ row: rowOf({ view: aView({ phase: 'answering' }) }) })).toBe('');
  });
});
