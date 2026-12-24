import type { ReactNode } from 'react';
import { PaneTitleRow } from '@goodboy/ui';
import type { Agent } from '@goodboy/types';
import { useAgentRouting } from '../../../../../shared/hooks/useAgentRouting';
import { providerIdOf } from '../../../../../shared/utils/providerIdOf';
import { SessionHeadMeta } from '../../SessionHeadMeta';

type Props = {
  readonly agent: Agent;
  readonly title: ReactNode;
  readonly state: ReactNode;
  readonly actions: ReactNode;
  readonly place: string | null;
  readonly isLead: boolean;
};

export const AgentPageHead = ({ agent, title, state, actions, place, isLead }: Props) => {
  const routing = useAgentRouting({ agent });
  return (
    <PaneTitleRow
      rowTestId="agent-header-title-row"
      title={title}
      meta={
        <SessionHeadMeta
          state={state}
          model={routing?.model ?? null}
          provider={providerIdOf({ value: routing?.provider ?? null })}
          isProviderNamed={!isLead}
          place={place}
        />
      }
      actions={actions}
    />
  );
};
