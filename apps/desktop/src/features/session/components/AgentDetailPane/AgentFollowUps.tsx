import { Band } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import type { FollowUpChild } from './followUpChildren';
import { AgentFollowUpChild } from './AgentFollowUpChild';

type Props = {
  readonly sessionId: SessionId;
  readonly followUps: ReadonlyArray<FollowUpChild>;
};

export const AgentFollowUps = ({ sessionId, followUps }: Props) => {
  if (followUps.length === 0) {
    return null;
  }
  return (
    <Band inset="content" label="Continue" hint="Follow-ups already picked up this agent's output.">
      <div className="flex flex-col gap-2">
        {followUps.map((entry) => (
          <AgentFollowUpChild key={entry.child.agent.id} entry={entry} sessionId={sessionId} />
        ))}
      </div>
    </Band>
  );
};
