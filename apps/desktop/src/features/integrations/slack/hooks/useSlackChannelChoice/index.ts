import type { WorkspaceId } from '@goodboy/types';
import { useCallback, useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import type { SlackChannel } from '../../client';
import { slackTiedChannels } from '../../connect/slackTiedChannels';
import { suggestedChannelsOf } from '../../connect/suggestedChannelsOf';
import type { SlackChannelRef } from '../../connect/slackChannelRef';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly followed: ReadonlyArray<SlackChannelRef>;
};

export const useSlackChannelChoice = ({ workspaceId, followed }: Params) => {
  const listed = useAppStore((state) => state.slackChannels[workspaceId]?.channels ?? EMPTY_ARRAY);
  const isLoading = useAppStore((state) => state.slackChannels[workspaceId]?.loading ?? true);
  const hasFailed = useAppStore(
    (state) => (state.slackChannels[workspaceId]?.error ?? null) !== null,
  );
  const refreshSlackChannels = useAppStore((state) => state.refreshSlackChannels);
  const projectNames = useAppStore(
    useShallow((state) =>
      state.projects
        .filter((project) => project.workspaceId === workspaceId)
        .map((project) => project.name),
    ),
  );
  const tiedChannelIds = useAppStore(
    useShallow((state) => slackTiedChannels({ state, workspaceId })),
  );
  const refresh = useCallback((): void => {
    void refreshSlackChannels({ workspaceId });
  }, [refreshSlackChannels, workspaceId]);

  useEffect(refresh, [refresh]);

  const suggested = useMemo(
    () => suggestedChannelsOf({ channels: listed, projectNames, tiedChannelIds }),
    [listed, projectNames, tiedChannelIds],
  );
  const channels = useMemo((): ReadonlyArray<SlackChannel> => {
    const known = new Set(listed.map(({ id }) => id));
    const unlisted = followed
      .filter(({ id }) => !known.has(id))
      .map(({ id, name }) => ({
        id,
        name,
        isMember: false,
        kind: 'public' as const,
        topic: null,
        memberCount: null,
      }));
    const rest = listed.filter(({ id }) => !suggested.has(id));
    const first = [...suggested.keys()].flatMap((id) => listed.filter((one) => one.id === id));
    return [...first, ...unlisted, ...rest];
  }, [listed, followed, suggested]);

  return { channels, suggested, isLoading, hasFailed, refresh };
};
