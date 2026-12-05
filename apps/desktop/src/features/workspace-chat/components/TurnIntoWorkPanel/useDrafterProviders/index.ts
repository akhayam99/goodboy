import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { isChatProvider, type ChatSummary, type ProviderId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import type { WorkDrafterChoice } from '../../../workDrafter';

type Params = {
  readonly chat: ChatSummary;
  readonly drafter: WorkDrafterChoice | null;
};

export const useDrafterProviders = ({ chat, drafter }: Params): ReadonlyArray<ProviderId> => {
  const connectedProviders = useAppStore(
    useShallow((state) =>
      state.providers
        .filter((provider) => provider.connection === 'connected')
        .map((provider) => provider.id),
    ),
  );
  return useMemo(() => {
    const offered: ReadonlyArray<ProviderId> = connectedProviders.filter(isChatProvider);
    const current = drafter?.provider ?? chat.provider;
    return offered.includes(current) ? offered : [...offered, current];
  }, [connectedProviders, drafter?.provider, chat.provider]);
};
