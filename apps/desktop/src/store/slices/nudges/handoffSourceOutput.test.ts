// @vitest-environment node
import { brandId } from '@goodboy/types';
import type { AgentId, IsoDateTime, ProviderRunId, SessionId } from '@goodboy/types';
import { IMPORT_ID_PREFIX } from '@goodboy/types/session-import';
import { anAgent } from '@goodboy/types/testing';
import { describe, expect, it } from 'vitest';
import { handoffSourceOutput } from './handoffSourceOutput';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const AGENT_ID = brandId<AgentId>({ value: 'agent-scout' });
const AT = brandId<IsoDateTime>({ value: '2026-10-06T14:56:25Z' });

describe('handoffSourceOutput', () => {
  it('hands over nothing when the agent only holds an imported chat', () => {
    const runId = brandId<ProviderRunId>({ value: `${IMPORT_ID_PREFIX}codex:mock-1:0` });

    expect(
      handoffSourceOutput({
        state: {
          sessionPhaseRuns: {
            [SESSION_ID]: [anAgent({ id: AGENT_ID, sessionId: SESSION_ID, name: 'Scout' })],
          },
          transcripts: {
            [AGENT_ID]: [{ kind: 'assistant_text', runId, delta: 'Said elsewhere.', at: AT }],
          },
        },
        sessionId: SESSION_ID,
        agentId: AGENT_ID,
      }),
    ).toEqual({ name: 'Scout', output: '' });
  });
});
