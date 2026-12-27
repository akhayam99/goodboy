import { useMemo } from 'react';
import type { Session } from '@goodboy/types';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { AutoWorkTime } from '../../../auto/chat/AutoWorkTime';
import { spentOfLimitTextOf } from '../../../auto/chat/spentOfLimitTextOf';
import { HeadDivider } from '../SessionHeadMeta/HeadDivider';
import { LeadHeaderWord } from './LeadHeaderWord';
import { RunHeadTime } from './RunHeadTime';

type Props = {
  readonly session: Session;
  readonly view: AutoTreeView;
};

export const RunHeadFacts = ({ session, view }: Props) => {
  const { rootAgentId } = view.tree;
  const agentIds = useMemo(
    () => [
      ...new Set([rootAgentId, ...view.delegations.map((delegation) => delegation.childAgentId)]),
    ],
    [rootAgentId, view.delegations],
  );
  return (
    <span
      data-run-head-facts=""
      className="flex min-w-0 items-center gap-1 whitespace-nowrap tabular-nums"
    >
      <LeadHeaderWord sessionId={session.id} rootAgentId={rootAgentId} hasClock={false} />
      <AutoWorkTime session={session}>
        <RunHeadTime agentIds={agentIds} />
      </AutoWorkTime>
      {view.budget === null ? null : (
        <>
          <HeadDivider />
          <span>{spentOfLimitTextOf({ facts: view.budget })}</span>
        </>
      )}
    </span>
  );
};
