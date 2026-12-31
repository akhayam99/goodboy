import type { AgentId, BrowserStep, TurnEvent } from '@goodboy/types';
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
