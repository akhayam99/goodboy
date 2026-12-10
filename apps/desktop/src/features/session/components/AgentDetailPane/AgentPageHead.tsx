import type { ReactNode } from 'react';
import { PaneTitleRow } from '@goodboy/ui';
import type { Agent } from '@goodboy/types';
import { SessionHeadMeta } from '../SessionHeadMeta';

type Props = {
  readonly agent: Agent;
  readonly title: ReactNode;
  readonly badge: ReactNode;
  readonly actions: ReactNode;
  readonly origin?: ReactNode;
};

export const AgentPageHead = ({ agent, title, badge, actions, origin }: Props) => (
  <PaneTitleRow
    rowTestId="agent-header-title-row"
    title={title}
    badge={badge}
    meta={<SessionHeadMeta branch={agent.branch} model={agent.modelOverride} origin={origin} />}
    actions={actions}
  />
);
