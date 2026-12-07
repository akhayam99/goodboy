import type { ReactNode } from 'react';
import { PaneTitleRow } from '@goodboy/ui';
import type { Agent } from '@goodboy/types';
import { agentHeadMetaOf } from './agentHeadMetaOf';

type Props = {
  readonly agent: Agent;
  readonly title: ReactNode;
  readonly badge: ReactNode;
  readonly actions: ReactNode;
};

export const AgentPageHead = ({ agent, title, badge, actions }: Props) => (
  <PaneTitleRow
    rowTestId="agent-header-title-row"
    title={title}
    badge={badge}
    meta={agentHeadMetaOf({ agent })}
    actions={actions}
  />
);
