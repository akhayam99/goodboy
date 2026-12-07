import { describe, expect, it } from 'vitest';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { historyRunLabelOf, historyRunPlaceOf } from './historyRunLinkOf';

const SESSION = brandId<SessionId>({ value: 's-northwind' });
const AGENT = brandId<AgentId>({ value: 'agent-implementer' });
const TITLE = 'Fix duplicate credit';

describe('history run link', () => {
  it('names the session and lands on its overview when the run has no lead agent', () => {
    const run = { sessionId: SESSION, leadAgentId: null };
    expect(historyRunLabelOf({ run, title: TITLE })).toBe('Open the session Fix duplicate credit');
    expect(historyRunPlaceOf({ run })).toMatchObject({
      at: 'session',
      sessionId: SESSION,
      view: { lens: null, agentId: null, target: null },
    });
  });

  it('names the run and lands on its lead agent', () => {
    const run = { sessionId: SESSION, leadAgentId: AGENT };
    expect(historyRunLabelOf({ run, title: TITLE })).toBe('Open the run in Fix duplicate credit');
    expect(historyRunPlaceOf({ run })).toEqual({ at: 'agent', sessionId: SESSION, agentId: AGENT });
  });
});
