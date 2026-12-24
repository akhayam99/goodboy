import type { ReactNode } from 'react';
import { PaneTitleRow } from '@goodboy/ui';
import type { Agent } from '@goodboy/types';
import { useAgentRouting } from '../../../../../shared/hooks/useAgentRouting';
import { providerIdOf } from '../../../../../shared/utils/providerIdOf';
import { SessionHeadMeta } from '../../SessionHeadMeta';

type Props = {
  readonly agent: Agent;
  readonly title: ReactNode;
  readonly badge: ReactNode;
  readonly actions: ReactNode;
  readonly address?: ReactNode;
  readonly origin?: ReactNode;
  readonly isWrapping?: boolean;
};

export const AgentPageHead = ({
  agent,
  title,
  badge,
  actions,
  address,
  origin,
  isWrapping = false,
}: Props) => {
  const routing = useAgentRouting({ agent });
  return (
    <PaneTitleRow
      rowTestId="agent-header-title-row"
      title={title}
      badge={badge}
      meta={
        <SessionHeadMeta
          address={address}
          branch={agent.branch}
          provider={providerIdOf({ value: routing?.provider ?? null })}
          model={routing?.model}
          origin={origin}
        />
      }
      actions={actions}
      isWrapping={isWrapping}
    />
  );
};
