import type { Agent, Session } from '@goodboy/types';
import { autoTreeOfAgent } from '../autoTreeOfAgent';
import { ComposerSpend } from '../spend/ComposerSpend';
import { useAutoTreeViews } from '../useAutoTreeViews';
import { AutoDockFromStore } from './AutoDockFromStore';

type Props = {
  readonly session: Session;
  readonly rootAgent: Agent;
};

export const SpendBoxFromStore = ({ session, rootAgent }: Props) => {
  const views = useAutoTreeViews({ sessionId: session.id });
  return (
    <>
      <AutoDockFromStore
        sessionId={session.id}
        rootAgent={rootAgent}
        onOpenArtifact={() => undefined}
      />
      <ComposerSpend
        session={session}
        agentId={rootAgent.id}
        tree={autoTreeOfAgent({ views, agentId: rootAgent.id })}
      />
    </>
  );
};
