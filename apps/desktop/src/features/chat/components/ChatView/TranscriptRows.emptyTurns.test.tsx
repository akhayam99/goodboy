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
import { cleanup, render, screen } from '@testing-library/react';
import { PANE_RHYTHM } from '@goodboy/ui';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TelemetryRecord,
  type TelemetryRecordId,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import type { TranscriptInsertion } from '../../../../shared/types/transcriptInsertion';
import { conversationRows } from '../../utils/conversationRows';
import type { TranscriptItem } from '../../utils/transcript-items';
import type { TurnFooterInfo } from '../../utils/turnOutcome';
import { ToastProvider } from '../../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import { TranscriptRows } from './TranscriptRows';

const SESSION_ID = brandId<SessionId>({ value: 'session-1' });
const AGENT_ID = brandId<AgentId>({ value: 'agent-lead' });

let useAppStore: Awaited<ReturnType<typeof importStore>>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const runOf = ({ n }: { readonly n: number }) => brandId<ProviderRunId>({ value: `run-${n}` });

const atOf = ({ n }: { readonly n: number }) =>
  brandId<IsoDateTime>({ value: new Date(Date.UTC(2026, 11, 7, 18, 0, n)).toISOString() });

const recordOf = ({ n }: { readonly n: number }): TelemetryRecord => ({
  id: brandId<TelemetryRecordId>({ value: `rec-${n}` }),
  runId: runOf({ n }),
  sessionId: SESSION_ID,
  kind: 'turn',
  provider: 'anthropic',
  model: 'claude-opus-5',
  inputTokens: 1000,
  outputTokens: 100,
  cachedInputTokens: 0,
  contextTokens: 1000,
  estimatedCostUsd: 0.01,
  recordedAt: atOf({ n }),
});

const userOf = ({ text }: { readonly text: string }): TranscriptItem => ({
  kind: 'user_text',
  key: 'user-1',
  text,
  at: atOf({ n: 0 }),
});

const textOf = ({ n, text }: { readonly n: number; readonly text: string }): TranscriptItem => ({
  kind: 'assistant_text',
  key: `text-${n}`,
  text,
  runId: runOf({ n }),
});

const toolOf = ({ n }: { readonly n: number }): TranscriptItem => ({
  kind: 'tool_call',
  key: `tool-${n}`,
  toolUseId: `use-${n}`,
  toolName: 'Grep',
  input: { pattern: 'ledger' },
  output: 'ok',
  isError: false,
  ended: true,
  runId: runOf({ n }),
  startedAt: atOf({ n }),
  endedAt: atOf({ n }),
});

const usageOf = ({ n }: { readonly n: number }): TranscriptItem => ({
  kind: 'usage',
  key: `usage-${n}`,
  usage: {
    inputTokens: 1000,
    outputTokens: 100,
    cachedInputTokens: 0,
    estimatedCostUsd: 0.01,
  },
  runId: runOf({ n }),
  at: atOf({ n }),
});

type MountParams = {
  readonly items: ReadonlyArray<TranscriptItem>;
  readonly runs: ReadonlyArray<number>;
  readonly insertions?: ReadonlyArray<TranscriptInsertion>;
  readonly footers?: ReadonlyMap<ProviderRunId, TurnFooterInfo>;
};

const mount = ({ items, runs, insertions = [], footers }: MountParams) => {
  useAppStore.setState({
    sessionTelemetry: { [SESSION_ID]: runs.map((n) => recordOf({ n })) },
  });
  return render(
    <ToastProvider>
      <ObjectMenuProvider>
        <ul>
          <TranscriptRows
            rows={conversationRows({ items, isLive: false })}
            oqByTurnOrdinal={new Map()}
            sessionId={SESSION_ID}
            selectedAgentId={AGENT_ID}
            workingDir={null}
            onRefreshAuth={() => undefined}
            onOpenDiff={() => undefined}
            isThinking={false}
            thinkingPhrase="Thinking"
            onRetryRun={() => undefined}
            retryingRunId={null}
            insertions={insertions}
            {...(footers !== undefined && { turnFooters: footers })}
          />
        </ul>
      </ObjectMenuProvider>
    </ToastProvider>,
  );
};

const footersIn = ({ container }: { readonly container: HTMLElement }): number =>
  container.querySelectorAll('button[aria-label="Turn detail"]').length;

const EMPTY_TURN_RULE = '[&>li[data-turn]:not(:has(>ul>li:not(:empty)))]:hidden';

const foldingCard: TranscriptInsertion = {
  key: 'agents-card',
  beforeMs: null,
  claimsLead: () => true,
  node: ({ leadLines }) => <div data-testid="agents-card">{`folded ${leadLines.length}`}</div>,
};

describe('a turn with nothing to show', () => {
  it('draws no model line for turns that only folded into the card or only ran tools', () => {
    const { container } = mount({
      runs: [1, 2, 3, 4, 5, 6],
      insertions: [foldingCard],
      items: [
        userOf({ text: 'Ship the Harborline export' }),
        toolOf({ n: 3 }),
        usageOf({ n: 3 }),
        toolOf({ n: 4 }),
        usageOf({ n: 4 }),
        toolOf({ n: 5 }),
        usageOf({ n: 5 }),
        textOf({ n: 1, text: 'Starting the planner in ledger-core.' }),
        usageOf({ n: 1 }),
        textOf({ n: 2, text: 'Planner is back, starting the builder.' }),
        usageOf({ n: 2 }),
        textOf({
          n: 6,
          text: 'The export is ready. Approve the plan above to start the builders.',
        }),
        usageOf({ n: 6 }),
      ],
    });

    expect(screen.getByTestId('agents-card').textContent).toBe('folded 2');
    expect(screen.queryByText('Starting the planner in ledger-core.')).toBeNull();
    expect(footersIn({ container })).toBe(1);
  });

  it('draws no model line and no empty row for text that is only a marker', () => {
    const { container } = mount({
      runs: [1, 2],
      items: [
        userOf({ text: 'Check payments-api' }),
        textOf({ n: 1, text: '[unsummarized step output, excerpt]' }),
        usageOf({ n: 1 }),
        textOf({ n: 2, text: 'Checked payments-api, nothing to change.' }),
        usageOf({ n: 2 }),
      ],
    });

    expect(footersIn({ container })).toBe(1);
    const rows = [...container.querySelectorAll('[data-turn] > ul > li')].filter(
      (row) => row.textContent === '' && row.childElementCount > 0,
    );
    expect(rows).toHaveLength(0);
  });

  it('hides the turn whose rows all draw nothing, so it pays no turn gap', () => {
    const deliveryOf = ({ n }: { readonly n: number }): TranscriptItem => ({
      kind: 'auto_delivery',
      key: `delivery-${n}`,
      runId: runOf({ n }),
      text: 'planner finished in ledger-core',
      at: atOf({ n }),
    });
    const { container } = mount({
      runs: [1, 2],
      items: [
        userOf({ text: 'Ship the Harborline export' }),
        deliveryOf({ n: 1 }),
        deliveryOf({ n: 2 }),
        textOf({ n: 2, text: 'Both planners are done.' }),
        usageOf({ n: 2 }),
      ],
    });
    const turns = [...container.querySelectorAll('[data-turn]')];
    const emptyTurns = turns.filter(
      (turn) => turn.querySelector(':scope > ul > li:not(:empty)') === null,
    );

    expect(PANE_RHYTHM.transcript.turns).toContain(EMPTY_TURN_RULE);
    expect(turns).toHaveLength(3);
    expect(emptyTurns).toHaveLength(1);
    expect(emptyTurns[0]?.textContent).toBe('');
    expect(emptyTurns[0]?.nextElementSibling?.textContent).toContain('Both planners are done.');
  });

  it('keeps the model line of a turn that has text', () => {
    const { container } = mount({
      runs: [1],
      items: [
        userOf({ text: 'Check notify-relay' }),
        textOf({ n: 1, text: 'notify-relay is healthy.' }),
        usageOf({ n: 1 }),
      ],
    });

    expect(screen.queryByText('notify-relay is healthy.')).not.toBeNull();
    expect(footersIn({ container })).toBe(1);
    expect(screen.queryByText('Opus 5')).not.toBeNull();
  });

  it('keeps the model line of a stopped turn that has no text', () => {
    const { container } = mount({
      runs: [1],
      footers: new Map([[runOf({ n: 1 }), { outcome: 'stopped', startedAt: atOf({ n: 0 }) }]]),
      items: [userOf({ text: 'Check Cascadia' }), usageOf({ n: 1 })],
    });

    expect(footersIn({ container })).toBe(1);
  });

  it('keeps the model line of a turn that ends in an error', () => {
    const { container } = mount({
      runs: [1],
      items: [
        userOf({ text: 'Check Northwind' }),
        {
          kind: 'error',
          key: 'error-1',
          message: 'The provider stopped answering.',
          runId: runOf({ n: 1 }),
        },
        usageOf({ n: 1 }),
      ],
    });

    expect(footersIn({ container })).toBe(1);
  });
});
