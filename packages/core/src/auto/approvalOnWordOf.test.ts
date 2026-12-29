import { describe, expect, it } from 'vitest';
import {
  approvalOnWordOf,
  type ApprovalMessageFact,
  type ApprovalPlanFact,
} from './approvalOnWordOf';

const PLAN: ApprovalPlanFact = {
  artifactId: 'plan-1',
  revision: 3,
  readyAt: 1_000,
  status: 'active',
};

type MessageParams = {
  readonly patch?: Partial<ApprovalMessageFact>;
};

const messageOf = ({ patch = {} }: MessageParams): ApprovalMessageFact => ({
  id: 'msg-approve',
  kind: 'user',
  origin: 'operator',
  hasOwnWords: true,
  createdAt: 2_000,
  acceptedRunId: 'run-now',
  ...patch,
});

type RunParams = {
  readonly messages?: ReadonlyArray<ApprovalMessageFact>;
  readonly plan?: ApprovalPlanFact | null;
  readonly revision?: number;
  readonly messageId?: string;
};

const run = ({
  messages = [messageOf({})],
  plan = PLAN,
  revision = 3,
  messageId = 'msg-approve',
}: RunParams) => approvalOnWordOf({ artifactId: 'plan-1', revision, messageId, plan, messages });

describe('approvalOnWordOf', () => {
  it('refuses a message that carries only the words of somebody else', () => {
    expect(run({ messages: [messageOf({ patch: { hasOwnWords: false } })] })).toEqual({
      kind: 'refused',
      reason: 'not_owner_message',
    });
  });

  it('accepts the owner message written after the version was ready', () => {
    expect(run({})).toEqual({ kind: 'ok' });
  });

  it('refuses a call that names no message the app knows', () => {
    expect(run({ messageId: 'msg-invented' })).toEqual({ kind: 'refused', reason: 'no_message' });
    expect(run({ messages: [] })).toEqual({ kind: 'refused', reason: 'no_message' });
  });

  it('refuses a message written before the version was ready', () => {
    const messages = [messageOf({ patch: { createdAt: 900 } })];
    expect(run({ messages })).toEqual({ kind: 'refused', reason: 'older_than_revision' });
  });

  it('refuses a message that is not the latest the owner wrote', () => {
    const messages = [
      messageOf({}),
      messageOf({ patch: { id: 'msg-later', createdAt: 2_500, acceptedRunId: null } }),
    ];
    expect(run({ messages })).toEqual({ kind: 'refused', reason: 'not_latest_message' });
  });

  it.each([
    ['a result from an agent', { kind: 'results', origin: null }],
    ['a question from an agent', { kind: 'question', origin: null }],
    ['a system row', { origin: 'system' as const }],
    ['a permission row', { origin: 'permission' as const }],
    ['a row with no origin', { origin: null }],
  ])('refuses %s', (_name, patch) => {
    const messages = [messageOf({ patch })];
    expect(run({ messages })).toEqual({ kind: 'refused', reason: 'not_owner_message' });
  });

  it('refuses a version that is no longer the latest', () => {
    expect(run({ revision: 2 })).toEqual({ kind: 'refused', reason: 'stale_revision' });
  });

  it('refuses a plan that is not active or not known', () => {
    expect(run({ plan: null })).toEqual({ kind: 'refused', reason: 'unknown_plan' });
    expect(run({ plan: { ...PLAN, status: 'consumed' } })).toEqual({
      kind: 'refused',
      reason: 'unknown_plan',
    });
  });

  it('refuses an owner message the Lead has not been given yet', () => {
    const messages = [messageOf({ patch: { acceptedRunId: null } })];
    expect(run({ messages })).toEqual({ kind: 'refused', reason: 'not_read_yet' });
  });

  it('accepts the owner message a run before this one delivered', () => {
    const messages = [messageOf({ patch: { acceptedRunId: 'run-before' } })];
    expect(run({ messages })).toEqual({ kind: 'ok' });
  });
});
