import type { ReactNode } from 'react';
import { PaneTitleRow } from '@goodboy/ui';
import type { Agent, SessionId } from '@goodboy/types';
import { FigmaFrameChip } from '../../figmaLink/components/FigmaFrameChip';
import { SessionHeadMeta } from '../SessionHeadMeta';

type Props = {
  readonly agent: Agent;
  readonly title: ReactNode;
  readonly badge: ReactNode;
  readonly actions: ReactNode;
  readonly origin?: ReactNode;
  readonly sessionId: SessionId;
};

export const AgentPageHead = ({ agent, title, badge, actions, origin, sessionId }: Props) => (
  <PaneTitleRow
    rowTestId="agent-header-title-row"
    title={title}
    badge={badge}
    meta={<SessionHeadMeta branch={agent.branch} model={agent.modelOverride} origin={origin} />}
    actions={
      <>
        <FigmaFrameChip sessionId={sessionId} />
        {actions}
      </>
    }
  />
);
