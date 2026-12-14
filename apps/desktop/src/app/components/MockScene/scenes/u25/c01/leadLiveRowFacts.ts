import { brandId, type ProviderRunId } from '@goodboy/types';
import {
  autoLiveRowOf,
  type AutoLiveRowFacts,
} from '../../../../../../features/auto/chat/autoLiveRowOf';
import { aDelegation, aView } from '../../../../../../features/auto/testing/autoViewFixtures';
import type { TranscriptItem } from '../../../../../../features/chat/utils/transcript-items';
import { sceneClock } from '../../../sceneClock';

const CLOCK = sceneClock({ anchor: '2026-10-16T09:01:12.000Z' });
const STARTED = CLOCK.iso({ at: '2026-10-16T09:00:49.000Z' });
const PHASE_AT = CLOCK.ms({ at: '2026-10-16T08:58:30.000Z' });
const RUN = brandId<ProviderRunId>({ value: 'run-harborline' });
const RUNNING = { kind: 'running', runId: RUN, startedAt: STARTED } as const;
const AGENT = { status: 'running', stoppedBy: undefined, stoppedAt: undefined } as const;

const TOOL: TranscriptItem = {
  kind: 'tool_call',
  key: 'tool-pnpm',
  toolUseId: 'tool-pnpm',
  toolName: 'Bash',
  input: { command: 'pnpm test --filter payments-api' },
  output: null,
  isError: false,
  ended: false,
  runId: RUN,
  startedAt: STARTED,
  endedAt: null,
};

const READ: TranscriptItem = {
  kind: 'tool_call',
  key: 'tool-read',
  toolUseId: 'tool-read',
  toolName: 'Read',
  input: { file_path: 'src/ledger/export.ts' },
  output: null,
  isError: false,
  ended: false,
  runId: RUN,
  startedAt: STARTED,
  endedAt: null,
};

export type LeadLiveRowState = 'deciding' | 'thinking' | 'reading' | 'running' | 'waiting';

type ViewParams = {
  readonly phase: 'deciding' | 'waiting';
};

const viewOf = ({ phase }: ViewParams) => {
  const view = aView({
    phase,
    delegations:
      phase === 'waiting'
        ? [
            aDelegation({ key: 'impl', role: 'implementer', state: 'running' }),
            aDelegation({ key: 'review', role: 'reviewer', state: 'running' }),
          ]
        : [],
  });
  return { ...view, tree: { ...view.tree, updatedAt: PHASE_AT } };
};

const FACTS: Record<LeadLiveRowState, () => AutoLiveRowFacts | null> = {
  deciding: () =>
    autoLiveRowOf({
      view: viewOf({ phase: 'deciding' }),
      rootTurn: null,
      rootAgent: AGENT,
      lastItem: undefined,
      project: null,
    }),
  thinking: () =>
    autoLiveRowOf({
      view: viewOf({ phase: 'deciding' }),
      rootTurn: RUNNING,
      rootAgent: AGENT,
      lastItem: undefined,
      project: null,
    }),
  reading: () =>
    autoLiveRowOf({
      view: viewOf({ phase: 'deciding' }),
      rootTurn: RUNNING,
      rootAgent: AGENT,
      lastItem: READ,
      project: null,
    }),
  running: () =>
    autoLiveRowOf({
      view: viewOf({ phase: 'deciding' }),
      rootTurn: RUNNING,
      rootAgent: AGENT,
      lastItem: TOOL,
      project: null,
    }),
  waiting: () =>
    autoLiveRowOf({
      view: viewOf({ phase: 'waiting' }),
      rootTurn: null,
      rootAgent: AGENT,
      lastItem: undefined,
      project: null,
      progress: '1 of 10 done',
    }),
};

type Params = {
  readonly state: LeadLiveRowState;
};

export const leadLiveRowFacts = ({ state }: Params): AutoLiveRowFacts | null => FACTS[state]();
