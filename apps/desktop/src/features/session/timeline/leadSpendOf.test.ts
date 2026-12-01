// @vitest-environment node

import { describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type Message,
  type MessageId,
  type ProviderRunId,
  type SessionId,
  type TelemetryRecord,
  type TelemetryRecordId,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { lastUserMessageMsOf } from './lastUserMessageMsOf';
import { leadSpendOf } from './leadSpendOf';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const LEAD = brandId<AgentId>({ value: 'agent-lead' });
const IMPLEMENTER = brandId<AgentId>({ value: 'agent-implementer-ledger-core' });
const LEAD_RUN = brandId<ProviderRunId>({ value: 'run-lead' });
const IMPLEMENTER_RUN = brandId<ProviderRunId>({ value: 'run-implementer' });

const AGENTS = [
  anAgent({ id: LEAD, sessionId: SESSION, name: 'Lead', runId: LEAD_RUN }),
  anAgent({
    id: IMPLEMENTER,
    sessionId: SESSION,
    name: 'Implementer',
    runId: IMPLEMENTER_RUN,
    parentAgentId: LEAD,
  }),
];

type RecordParams = {
  readonly id: string;
  readonly runId: ProviderRunId;
  readonly costUsd: number;
  readonly at: string;
};

const recordOf = ({ id, runId, costUsd, at }: RecordParams): TelemetryRecord => ({
  id: brandId<TelemetryRecordId>({ value: id }),
  runId,
  sessionId: SESSION,
  kind: 'turn',
  provider: 'anthropic',
  model: 'claude-sonnet-5-5',
  inputTokens: 1_000,
  outputTokens: 100,
  estimatedCostUsd: costUsd,
  recordedAt: brandId<IsoDateTime>({ value: at }),
});

const RECORDS = [
  recordOf({ id: 't1', runId: LEAD_RUN, costUsd: 6, at: '2026-11-25T16:42:00.000Z' }),
  recordOf({ id: 't2', runId: IMPLEMENTER_RUN, costUsd: 2, at: '2026-11-25T16:50:00.000Z' }),
  recordOf({ id: 't3', runId: LEAD_RUN, costUsd: 0.5, at: '2026-11-30T09:01:00.000Z' }),
  recordOf({ id: 't4', runId: IMPLEMENTER_RUN, costUsd: 0.25, at: '2026-11-30T09:05:00.000Z' }),
];

type MessageParams = {
  readonly id: string;
  readonly agentId: AgentId;
  readonly role: Message['role'];
  readonly at: string;
};

const messageOf = ({ id, agentId, role, at }: MessageParams): Message => ({
  id: brandId<MessageId>({ value: id }),
  sessionId: SESSION,
  agentId,
  role,
  content: 'Fix the back button on ledger-core',
  createdAt: brandId<IsoDateTime>({ value: at }),
});

const MESSAGES = [
  messageOf({ id: 'm1', agentId: LEAD, role: 'user', at: '2026-11-25T16:40:00.000Z' }),
  messageOf({ id: 'm2', agentId: LEAD, role: 'assistant', at: '2026-11-30T09:00:30.000Z' }),
  messageOf({ id: 'm3', agentId: LEAD, role: 'user', at: '2026-11-30T09:00:00.000Z' }),
  messageOf({ id: 'm4', agentId: IMPLEMENTER, role: 'user', at: '2026-11-30T09:30:00.000Z' }),
];

describe('lastUserMessageMsOf', () => {
  it('reads the newest user message of that agent only', () => {
    expect(lastUserMessageMsOf({ messages: MESSAGES, agentId: LEAD })).toBe(
      Date.parse('2026-11-30T09:00:00.000Z'),
    );
  });

  it('has no time for an agent nobody wrote to', () => {
    expect(lastUserMessageMsOf({ messages: [], agentId: LEAD })).toBeNull();
  });
});

describe('leadSpendOf for the current request', () => {
  it('counts every turn when no window is given', () => {
    const spend = leadSpendOf({
      records: RECORDS,
      agents: AGENTS,
      agentRunHistory: {},
      agentId: LEAD,
    });

    expect(spend).toEqual({ ownUsd: 6.5, runUsd: 8.75, hasHelpers: true, isForRequest: false });
  });

  it('counts only what was spent since the last user message', () => {
    const spend = leadSpendOf({
      records: RECORDS,
      agents: AGENTS,
      agentRunHistory: {},
      agentId: LEAD,
      sinceMs: lastUserMessageMsOf({ messages: MESSAGES, agentId: LEAD }),
    });

    expect(spend).toEqual({ ownUsd: 0.5, runUsd: 0.75, hasHelpers: true, isForRequest: true });
  });

  it('starts from zero right after a new user message', () => {
    const spend = leadSpendOf({
      records: RECORDS,
      agents: AGENTS,
      agentRunHistory: {},
      agentId: LEAD,
      sinceMs: Date.parse('2026-11-30T10:00:00.000Z'),
    });

    expect(spend).toEqual({ ownUsd: 0, runUsd: 0, hasHelpers: true, isForRequest: true });
  });
});
