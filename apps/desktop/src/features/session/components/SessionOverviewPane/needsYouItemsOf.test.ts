// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import { actionCardsOf } from '../../central/next/actionCardsOf';
import { needsYouItemsOf } from './needsYouItemsOf';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });

type AgentParams = {
  readonly key: string;
};

const agentIdOf = ({ key }: AgentParams): AgentId => brandId<AgentId>({ value: `agent-${key}` });

const cardOf = ({ key }: AgentParams) =>
  actionCardsOf({
    owners: [],
    suggestions: [
      {
        id: `approve-tool:${agentIdOf({ key })}`,
        kind: 'approve-tool',
        priority: 1,
        band: 0,
        title: 'Approve a command',
        detail: `${key} wants to run Bash`,
        sessionId: SESSION,
        targetKey: `agent:${agentIdOf({ key })}`,
        fingerprint: `approve-tool:${key}`,
        payload: {
          agentId: agentIdOf({ key }),
          agentLabel: key,
          toolUseId: `tool-${key}`,
          toolName: 'Bash',
        },
      },
    ],
    autoTargets: [],
  });

const PERMISSION = {
  agentId: agentIdOf({ key: 'implementer' }),
  mountId: null,
  ask: {
    kind: 'permission_request' as const,
    key: 'run-1:tool-implementer',
    runId: brandId<ProviderRunId>({ value: 'run-1' }),
    toolUseId: 'tool-implementer',
    toolName: 'Bash',
    input: { command: 'pnpm test' },
    at: brandId<IsoDateTime>({ value: '2026-12-25T10:00:00.000Z' }),
  },
};

describe('needsYouItemsOf', () => {
  it('asks for one command once: the request itself, not the step that points at it', () => {
    const items = needsYouItemsOf({
      moves: [...cardOf({ key: 'implementer' }), ...cardOf({ key: 'tester' })],
      questions: [],
      permission: PERMISSION,
      leadWaits: [],
      browserAsk: null,
    });

    expect(items.map((item) => item.id)).toEqual([
      'suggestion:approve-tool:agent-tester',
      'permission:agent-implementer:run-1:tool-implementer',
    ]);
  });

  it('keeps the step while the request itself is not read', () => {
    const items = needsYouItemsOf({
      moves: cardOf({ key: 'implementer' }),
      questions: [],
      permission: null,
      leadWaits: [],
      browserAsk: null,
    });

    expect(items).toHaveLength(1);
  });
});
