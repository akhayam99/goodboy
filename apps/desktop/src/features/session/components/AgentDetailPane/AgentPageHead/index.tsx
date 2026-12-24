import type { ReactNode } from 'react';
import { PaneTitleRow } from '@goodboy/ui';
import type { Agent, Session } from '@goodboy/types';
import { useHeadRouting } from '../../../../../shared/hooks/useHeadRouting';
import { SessionHeadMeta } from '../../SessionHeadMeta';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly title: ReactNode;
  readonly state: ReactNode;
  readonly actions: ReactNode;
  readonly place: string | null;
  readonly isLead: boolean;
};

export const AgentPageHead = ({ session, agent, title, state, actions, place, isLead }: Props) => {
  const routing = useHeadRouting({ session, agent });
  return (
    <PaneTitleRow
      rowTestId="agent-header-title-row"
      title={title}
      meta={
        <SessionHeadMeta
          state={state}
          model={routing.model}
          provider={routing.provider}
          isProviderNamed={!isLead}
          place={place}
        />
      }
      actions={actions}
    />
  );
};
