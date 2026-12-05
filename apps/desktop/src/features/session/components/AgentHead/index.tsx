import type { ReactNode } from 'react';
import { StatusDot } from '@goodboy/ui';
import type { Agent, Session } from '@goodboy/types';
import { HeadSlotPortal } from '../HeadSlotPortal';
import { LeadSessionTitle } from '../LeadHead/LeadSessionTitle';
import { useAgentGlance } from '../AgentDetailPane/useAgentGlance';
import { useReadingClaim } from '../AgentDetailPane/useReadingClaim';
import { AgentHeadParent } from './AgentHeadParent';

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
      <LeadSessionTitle session={session} />
      <span aria-hidden className="shrink-0 text-faint-foreground">
        /
      </span>
      <AgentHeadParent sessionId={session.id} />
      <h1 className="flex min-w-0 shrink items-center text-row text-foreground">{title}</h1>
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
