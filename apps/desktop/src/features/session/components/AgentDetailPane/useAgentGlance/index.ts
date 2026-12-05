import { useMemo } from 'react';
import type { Agent, Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { useConversationGlance } from '../../../../../store/hooks/useConversationGlance';
import { autoChildStatusOf } from '../../../../auto/autoChildStatusOf';
import { delegationGlanceOf } from '../../../glance/delegationGlanceOf';
import type { Glance } from '../../../glance/glanceOf';

type Params = {
  readonly session: Session;
  readonly agent: Agent;
};

export const useAgentGlance = ({ session, agent }: Params): Glance => {
  const conversationGlance = useConversationGlance({
    sessionId: session.id,
    agent,
    autoView: null,
  });
  const views = useAppStore((state) => state.autoTreeViews[session.id]);
  const childStatus = useMemo(() => autoChildStatusOf({ views, agent }), [views, agent]);
  return childStatus === null ? conversationGlance : delegationGlanceOf({ status: childStatus });
};
