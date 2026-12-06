import type { ReactNode } from 'react';
import { PaneRowTitle, StatusDot } from '@goodboy/ui';
import type { Agent, Session } from '@goodboy/types';
import { HeadSlotPortal } from './HeadSlotPortal';
import { LeadSessionTitle } from './LeadHead/LeadSessionTitle';
import { SessionCrumbs } from './SessionCrumbs';
import { useAgentGlance } from './AgentDetailPane/useAgentGlance';
import { useReadingClaim } from './AgentDetailPane/useReadingClaim';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly title: ReactNode;
  readonly tail: ReactNode;
};

export const AgentHead = ({ session, agent, title, tail }: Props) => {
  const glance = useAgentGlance({ session, agent });
  useReadingClaim();
  return (
    <HeadSlotPortal slot="row">
      <SessionCrumbs
        session={session}
        root={<LeadSessionTitle session={session} />}
        current={<PaneRowTitle>{title}</PaneRowTitle>}
      />
      <StatusDot
        tone={glance.tone}
        size="sm"
        pulsing={glance.isLive}
        ariaLabel={glance.word}
        title={glance.word}
      />
      <span className="flex-1" />
      {tail}
    </HeadSlotPortal>
  );
};
