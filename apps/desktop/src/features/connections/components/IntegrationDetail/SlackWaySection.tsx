import type { SlackIntegrationBinding, WorkspaceId } from '@goodboy/types';
import { SkeletonText } from '@goodboy/ui';
import { Suspense } from 'react';
import { useAppStore } from '../../../../store';
import { LazySlackWay } from '../../../integrations/slack/SlackSettings/LazySlackWay';
import { wayPersonOf } from '../../../team/way/wayPersonOf';
import { ToolSection } from './ToolSection';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly slack: SlackIntegrationBinding;
};

export const SlackWaySection = ({ workspaceId, slack }: Props) => {
  const hasPerson = useAppStore((state) => wayPersonOf({ state, workspaceId }) !== null);
  if (!hasPerson) {
    return null;
  }
  return (
    <ToolSection label="How you write">
      <Suspense fallback={<SkeletonText lines={1} label="Loading how you write" />}>
        <LazySlackWay key={workspaceId} workspaceId={workspaceId} slack={slack} />
      </Suspense>
    </ToolSection>
  );
};
