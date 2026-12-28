// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type Agent,
  type AgentId,
  type MountId,
  type ProviderRunId,
  type SessionId,
  type TurnState,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { nowIso } from '../../store/slices/project-mounts/nowIso';
import { folderWriterOf, type WriterState } from './folderWriterOf';

const sessionId = brandId<SessionId>({ value: 'session-harborline' });
const mountId = brandId<MountId>({ value: 'mount-ledger-core' });
const AT = nowIso({});
const RUNNING: TurnState = {
  kind: 'running',
  runId: brandId<ProviderRunId>({ value: 'run-1' }),
  startedAt: AT,
};
const STARTING: TurnState = { kind: 'starting', startedAt: AT };

type AgentParams = {
  readonly name: string;
  readonly kind: 'implementer' | 'resolver';
};

const agentOf = ({ name, kind }: AgentParams): Agent =>
  anAgent({
    id: brandId<AgentId>({ value: name }),
    sessionId,
    name,
    kind,
    status: 'running',
    mountId,
  });

type WriterParams = {
  readonly agents: ReadonlyArray<Agent>;
  readonly turns?: ReadonlyArray<TurnState>;
  readonly attempts?: WriterState['sessionResolveAttempts'];
};

const writerOf = ({ agents, turns = [], attempts = {} }: WriterParams): string | null =>
  folderWriterOf({
    state: {
      sessionPhaseRuns: { [sessionId]: agents },
      sessionProjectMounts: {},
      agentTurnState: Object.fromEntries(
        agents.flatMap((agent, index) => {
          const turn = turns[index];
          return turn === undefined ? [] : [[agent.id, turn]];
        }),
      ),
      sessionResolveAttempts: attempts,
    },
    sessionId,
    mountId,
  })?.name ?? null;

const FIXER = agentOf({ name: 'Fix 2 comments', kind: 'resolver' });
const FIRST = agentOf({ name: 'Add the retry cap', kind: 'implementer' });
const SECOND = agentOf({ name: 'Fix the push', kind: 'implementer' });

describe('folderWriterOf', () => {
  it('does not hold for a comment fixer whose attempts were not read yet', () => {
    expect(writerOf({ agents: [FIXER] })).toBeNull();
  });

  it('holds for a comment fixer that works in the folder once its attempts are read', () => {
    expect(writerOf({ agents: [FIXER], attempts: { [sessionId]: [] } })).toBe('Fix 2 comments');
  });

  it('holds for any other agent whether the attempts were read or not', () => {
    expect(writerOf({ agents: [FIRST] })).toBe('Add the retry cap');
  });

  it('names the agent that runs before the one that is only starting', () => {
    expect(writerOf({ agents: [FIRST, SECOND], turns: [STARTING, RUNNING] })).toBe('Fix the push');
  });

  it('names the one that is starting when nobody runs', () => {
    expect(writerOf({ agents: [FIRST], turns: [STARTING] })).toBe('Add the retry cap');
  });
});
