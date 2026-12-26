import type { SessionId } from '@goodboy/types';
import { PublishRunRow } from './PublishRunRow';
import type { PublishRow } from './publishRowsOf';
import { usePublishAct } from './usePublishAct';

type Props = {
  readonly sessionId: SessionId;
  readonly rows: ReadonlyArray<PublishRow>;
  readonly look?: 'page' | 'row';
};

export const AgentPush = ({ sessionId, rows, look = 'page' }: Props) => {
  const publishing = usePublishAct();
  return (
    <PublishRunRow
      rows={rows}
      busyIds={publishing.busyIds}
      look={look}
      onAct={({ act, delegationIds, isRemembered }) =>
        void publishing.act({ act, delegationIds, sessionId, isRemembered })
      }
    />
  );
};
