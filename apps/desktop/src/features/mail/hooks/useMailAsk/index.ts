import type { WorkspaceId } from '@goodboy/types';
import { useEffect, useRef } from 'react';
import { useAppStore } from '../../../../store';
import type { MailGroup } from '../../view/mailGroupsOf';
import type { MailSelection } from '../useMailSelection';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly groups: ReadonlyArray<MailGroup>;
  readonly hiddenGroups: ReadonlyArray<MailGroup>;
  readonly selection: Pick<MailSelection, 'open' | 'entry'>;
};

export const useMailAsk = ({ workspaceId, groups, hiddenGroups, selection }: Params): void => {
  const ask = useAppStore((state) => state.mailAsks[workspaceId] ?? null);
  const openedAsk = useRef<number | null>(null);
  const openHash = selection.entry?.hash ?? null;
  const asked =
    ask === null || ask.rowHash === openHash
      ? undefined
      : [...groups, ...hiddenGroups]
          .flatMap(({ entries }) => entries)
          .find(({ hash }) => hash === ask.rowHash);

  useEffect(() => {
    if (ask === null || asked === undefined || openedAsk.current === ask.askedAt) {
      return;
    }
    openedAsk.current = ask.askedAt;
    selection.open({ entry: asked });
  });

  useEffect(() => {
    const { noteMailOnScreen } = useAppStore.getState();
    noteMailOnScreen({ workspaceId, rowHash: openHash });
    return () => noteMailOnScreen({ workspaceId, rowHash: null });
  }, [workspaceId, openHash]);
};
