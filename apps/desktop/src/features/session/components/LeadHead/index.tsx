import type { ReactNode } from 'react';
import { PaneRowTitle } from '@goodboy/ui';
import type { Agent, Session } from '@goodboy/types';
import { AgentKindChip } from '../../../../shared/components/AgentKindChip';
import { HeadSlotPortal } from '../HeadSlotPortal';
import { LeadRunSwitch } from './LeadRunSwitch';
import { LeadSessionTitle } from './LeadSessionTitle';
import { SessionCrumbs } from '../SessionCrumbs';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly title: ReactNode;
  readonly tail: ReactNode;
};

export const LeadHead = ({ session, agent, title, tail }: Props) => (
  <HeadSlotPortal slot="row">
    <SessionCrumbs
      session={session}
      root={<LeadSessionTitle session={session} />}
      current={
        <span className="flex min-w-0 shrink items-center gap-1">
          <PaneRowTitle>{title}</PaneRowTitle>
          <LeadRunSwitch session={session} agentId={agent.id} />
        </span>
      }
    />
    <AgentKindChip kind="auto" density="bare" />
    <span className="flex-1" />
    {tail}
  </HeadSlotPortal>
);
