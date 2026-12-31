import {
  brandId,
  type AgentId,
  type BrowserStep,
  type SessionId,
  type TurnEvent,
} from '@goodboy/types';
import type { Database } from '../client';
import { parseJsonColumn } from '../shared/parseJsonColumn';
import { isStoredTurnEvent } from './turn-event';

type PayloadRow = {
  readonly payload: string;
};

type Params = {
  readonly db: Database;
  readonly agentId: AgentId;
};

export const listBrowserSteps = async ({
  db,
  agentId,
}: Params): Promise<ReadonlyArray<BrowserStep>> => {
  const rows = await db.select<PayloadRow>(
    `SELECT payload FROM turn_events
     WHERE agent_id = ? AND json_valid(payload)
       AND json_extract(payload, '$.kind') = 'browser_step'
     ORDER BY created_at ASC, rowid ASC`,
    [agentId],
  );
  return rows.flatMap((row) => {
    const event = parseJsonColumn<TurnEvent | null>({
      value: row.payload,
      isValid: isStoredTurnEvent,
      fallback: null,
    });
    if (event?.kind !== 'browser_step') {
      return [];
    }
    const { kind: _kind, at, ...facts } = event;
    return [{ ...facts, at: Date.parse(at) }];
  });
};

type AgentRow = {
  readonly child_agent_id: string;
};

type RunParams = {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly runId: string;
};

export const agentOfAutoRun = async ({
  db,
  sessionId,
  runId,
}: RunParams): Promise<AgentId | null> => {
  const [row] = await db.select<AgentRow>(
    `SELECT d.child_agent_id FROM auto_attempts a
     JOIN auto_delegations d ON d.id = a.delegation_id
     JOIN auto_trees t ON t.id = d.tree_id
     WHERE a.run_id = ? AND t.session_id = ?
     LIMIT 1`,
    [runId, sessionId],
  );
  return row === undefined ? null : brandId<AgentId>({ value: row.child_agent_id });
};
