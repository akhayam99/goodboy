import type { Agent, Session } from '@goodboy/types';
import { LeadPageBody } from './LeadPageBody';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly shownAgent?: Agent;
  readonly isChatActive: boolean;
  readonly onBack: () => void;
};

export const LeadPage = ({ session, agent, shownAgent = agent, isChatActive, onBack }: Props) => (
  <LeadPageBody
    session={session}
    agent={agent}
    shownAgent={shownAgent}
    isChatActive={isChatActive}
    onBack={onBack}
  />
);
