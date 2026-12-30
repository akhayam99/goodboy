import type { TeamThreadKey } from '@goodboy/types';
import { WORKSPACE_ID } from '../../BoardScene';

type Params = TeamThreadKey & {
  readonly payload: unknown;
  readonly at: number;
};

export const teamDraftRowsOf = ({
  payload,
  channelId,
  threadTs,
  at,
}: Params): ReadonlyArray<unknown> | null => {
  if (!JSON.stringify(payload).includes("$.threadTs') = ?")) {
    return null;
  }
  return [
    {
      id: 'mock-team-draft',
      workspace_id: WORKSPACE_ID,
      session_id: 'mock-team-draft-session',
      provider: 'slack',
      verb: 'reply',
      target_json: JSON.stringify({ channelId, threadTs }),
      body: 'The fix for the cent is in review in payments-api. It goes out on Thursday.',
      status: 'pending',
      created_at: at,
      updated_at: at,
      decided_at: null,
    },
  ];
};
