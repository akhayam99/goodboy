import { describe, expect, it } from 'vitest';
import { brandId, type AgentId, type ResolveAttempt, type SessionId } from '@goodboy/types';
import { MOUNT_TARGET } from '../../app/components/MockScene/scenes/resolveSeed';
import type { ResolveCandidateWithItems } from '../../store/slices/resolve/state';
import { holdsReadyNoteFix } from './holdsReadyNoteFix';
import { noteThreadId } from './notes/noteThread';
import { replyBlockerOf } from './replyBlockerOf';

type AttemptParams = {
  readonly id: string;
  readonly noteId: string;
};

type CandidateParams = {
  readonly id: string;
  readonly itemId: string;
  readonly baseSha: string;
  readonly candidateSha: string;
  readonly revision: number;
};

const SESSION_ID = brandId<SessionId>({ value: 'session-reply' });
const WORKTREE = MOUNT_TARGET.worktreePath;

const attemptOf = ({ id, noteId }: AttemptParams): ResolveAttempt => ({
  id,
  sessionId: SESSION_ID,
  agentId: brandId<AgentId>({ value: `agent-${id}` }),
  prNumber: null,
  threadIds: [noteThreadId({ noteId })],
  provider: 'anthropic',
  model: 'claude-sonnet-5-5',
  effort: 'medium',
  instructions: null,
  phase: 'finished',
  mountTarget: MOUNT_TARGET,
  startedAt: 1,
  endedAt: 2,
  error: null,
  createdAt: 1,
  batchId: `batch-${id}`,
  copyPath: null,
  launchChoice: null,
});

const candidateOf = ({
  id,
  itemId,
  baseSha,
  candidateSha,
  revision,
}: CandidateParams): ResolveCandidateWithItems => ({
  candidate: {
    id,
    sessionId: SESSION_ID,
    revision,
    baseSha,
    candidateSha,
    worktreePath: WORKTREE,
    mountTarget: MOUNT_TARGET,
    state: 'ready',
    integratedSha: null,
    createdAt: revision,
    updatedAt: revision,
  },
  items: [{ candidateId: id, queueItemId: itemId, itemRevision: 1 }],
});

const OWN_ATTEMPT = attemptOf({ id: 'own', noteId: 'note-own' });
const OTHER_ATTEMPT = attemptOf({ id: 'other', noteId: 'note-other' });
const OWN = candidateOf({
  id: 'own',
  itemId: 'item-own',
  baseSha: 'base',
  candidateSha: 'sha-own',
  revision: 1,
});
const OTHER = candidateOf({
  id: 'other',
  itemId: 'item-other',
  baseSha: 'base',
  candidateSha: 'sha-other',
  revision: 2,
});

describe('replyBlockerOf', () => {
  it('lets a reply through on the ready fix of the comment itself', () => {
    expect(
      replyBlockerOf({
        attempt: OWN_ATTEMPT,
        itemId: 'item-own',
        candidates: [OWN],
        attempts: [OWN_ATTEMPT],
      }),
    ).toBeNull();
    expect(holdsReadyNoteFix({ attempt: OWN_ATTEMPT, itemId: 'item-own', candidates: [OWN] })).toBe(
      true,
    );
  });

  it('names the ready fix of another comment that holds the lane', () => {
    expect(
      replyBlockerOf({
        attempt: OWN_ATTEMPT,
        itemId: 'item-own',
        candidates: [OTHER],
        attempts: [OWN_ATTEMPT, OTHER_ATTEMPT],
      }),
    ).toBe('item-other');
    expect(
      holdsReadyNoteFix({ attempt: OWN_ATTEMPT, itemId: 'item-own', candidates: [OTHER] }),
    ).toBe(false);
  });

  it('still names the other fix when the comment has a ready fix of its own', () => {
    expect(
      replyBlockerOf({
        attempt: OWN_ATTEMPT,
        itemId: 'item-own',
        candidates: [OWN, OTHER],
        attempts: [OWN_ATTEMPT, OTHER_ATTEMPT],
      }),
    ).toBe('item-other');
  });

  it('blocks nothing for a comment that never ran', () => {
    expect(
      replyBlockerOf({ attempt: null, itemId: 'item-own', candidates: [OTHER], attempts: [] }),
    ).toBeNull();
  });
});
