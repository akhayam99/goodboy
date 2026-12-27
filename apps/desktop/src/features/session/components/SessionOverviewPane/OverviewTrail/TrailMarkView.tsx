import { ICON_SIZE, tintClasses } from '@goodboy/ui';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { AgentRing } from '../AgentRing';
import { WorkEntryMark } from '../../WorkEntryRow/WorkEntryMark';
import type { TrailItemRow } from './trailRowsOf';

type Props = {
  readonly sessionId: SessionId;
  readonly row: TrailItemRow;
};

export const TrailMarkView = ({ sessionId, row }: Props) => {
  if (row.kind === 'request') {
    return <WorkEntryMark entry={row.work} />;
  }
  if (row.kind === 'fact') {
    const { icon: Icon, tone } = row.mark;
    return (
      <Icon
        size={ICON_SIZE.notice}
        aria-hidden
        className={tone === 'neutral' ? 'text-muted-foreground' : tintClasses(tone).icon}
      />
    );
  }
  return row.agentId === null ? null : (
    <AgentRing
      sessionId={sessionId}
      agentId={brandId<AgentId>({ value: row.agentId })}
      state={row.state}
    />
  );
};
