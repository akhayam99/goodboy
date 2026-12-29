import { useEffect, useState } from 'react';
import type { IntegrationDraft, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { loadOpenSlackDrafts } from '../drafts';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly channelId: string;
  readonly threadTs: string;
};

export const useSlackDraft = ({
  workspaceId,
  channelId,
  threadTs,
}: Params): IntegrationDraft | null => {
  const revision = useAppStore((state) => state.slackDraftsRevision);
  const [draft, setDraft] = useState<IntegrationDraft | null>(null);

  useEffect(() => {
    let isCurrent = true;
    void loadOpenSlackDrafts({ workspaceId, channelId, threadTs })
      .then((drafts) => {
        if (isCurrent) {
          setDraft(drafts[0] ?? null);
        }
      })
      .catch(() => undefined);
    return () => {
      isCurrent = false;
    };
  }, [workspaceId, channelId, threadTs, revision]);

  const isHere =
    draft?.workspaceId === workspaceId &&
    draft.target.channelId === channelId &&
    draft.target.threadTs === threadTs;
  return isHere ? draft : null;
};
