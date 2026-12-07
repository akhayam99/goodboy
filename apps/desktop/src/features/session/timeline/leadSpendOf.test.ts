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
  type TurnEvent,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { lastHumanInputMsOf } from './lastHumanInputMsOf';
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

const iso = (at: string): IsoDateTime => brandId<IsoDateTime>({ value: at });

const HUMAN_ASK: TurnEvent = {
  kind: 'user_text',
  runId: LEAD_RUN,
  text: 'Fix the back button on ledger-core',
  at: iso('2026-11-30T09:00:00.000Z'),
};

const HELPER_DELIVERY: TurnEvent = {
  kind: 'user_text',
  runId: LEAD_RUN,
  text: 'Implementer result for ledger-core',
  deliveredBy: 'auto',
  at: iso('2026-11-30T09:03:00.000Z'),
};

const FOLLOW_UP: TurnEvent = {
  kind: 'operator_text',
  runId: LEAD_RUN,
  text: 'Also cover notify-relay',
  at: iso('2026-11-30T09:04:00.000Z'),
};

describe('lastHumanInputMsOf', () => {
  it('skips an automatic helper delivery and keeps the human request', () => {
    expect(
      lastHumanInputMsOf({
        events: [HUMAN_ASK, HELPER_DELIVERY],
        messages: MESSAGES,
        agentId: LEAD,
      }),
    ).toBe(Date.parse('2026-11-30T09:00:00.000Z'));
  });

  it('moves to a human follow up written after the request', () => {
    expect(
      lastHumanInputMsOf({
        events: [HUMAN_ASK, HELPER_DELIVERY, FOLLOW_UP],
        messages: MESSAGES,
        agentId: LEAD,
      }),
    ).toBe(Date.parse('2026-11-30T09:04:00.000Z'));
  });

  it('falls back to the first request of that agent when no transcript is loaded', () => {
    expect(lastHumanInputMsOf({ events: [], messages: MESSAGES, agentId: LEAD })).toBe(
      Date.parse('2026-11-25T16:40:00.000Z'),
    );
  });

  it('falls back to the first request when the transcript holds only helper deliveries', () => {
    expect(
      lastHumanInputMsOf({ events: [HELPER_DELIVERY], messages: MESSAGES, agentId: LEAD }),
    ).toBe(Date.parse('2026-11-25T16:40:00.000Z'));
  });

  it('has no time for an agent nobody wrote to', () => {
    expect(lastHumanInputMsOf({ events: [], messages: [], agentId: LEAD })).toBeNull();
  });

  it('still counts every known cost when no human input marker exists anywhere', () => {
    const spend = leadSpendOf({
      records: RECORDS,
      agents: AGENTS,
      agentRunHistory: {},
      agentId: LEAD,
      sinceMs: lastHumanInputMsOf({ events: [HELPER_DELIVERY], messages: [], agentId: LEAD }),
    });

    expect(spend).toEqual({
      ownUsd: 6.5,
      runUsd: 8.75,
      hasHelpers: true,
      isForRequest: false,
      helpers: [{ agentId: IMPLEMENTER, name: 'Implementer', usd: 2.25 }],
    });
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

    expect(spend).toEqual({
      ownUsd: 6.5,
      runUsd: 8.75,
      hasHelpers: true,
      isForRequest: false,
      helpers: [{ agentId: IMPLEMENTER, name: 'Implementer', usd: 2.25 }],
    });
  });

  it('keeps every cost of the request when a helper delivery lands in the middle', () => {
    const spend = leadSpendOf({
      records: RECORDS,
      agents: AGENTS,
      agentRunHistory: {},
      agentId: LEAD,
      sinceMs: lastHumanInputMsOf({
        events: [HUMAN_ASK, HELPER_DELIVERY],
        messages: MESSAGES,
        agentId: LEAD,
      }),
    });

    expect(spend).toEqual({
      ownUsd: 0.5,
      runUsd: 0.75,
      hasHelpers: true,
      isForRequest: true,
      helpers: [{ agentId: IMPLEMENTER, name: 'Implementer', usd: 0.25 }],
    });
  });

  it('starts from zero right after a new user message', () => {
    const spend = leadSpendOf({
      records: RECORDS,
      agents: AGENTS,
      agentRunHistory: {},
      agentId: LEAD,
      sinceMs: Date.parse('2026-11-30T10:00:00.000Z'),
    });

    expect(spend).toEqual({
      ownUsd: 0,
      runUsd: 0,
      hasHelpers: true,
      isForRequest: true,
      helpers: [{ agentId: IMPLEMENTER, name: 'Implementer', usd: 0 }],
    });
  });
});
