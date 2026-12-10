import type { ProviderId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { fallbackWorkDrafter, parseWorkDrafter, type WorkDrafterChoice } from './workDrafter';

type Params = {
  readonly raw: string | null;
  readonly chat: { readonly provider: ProviderId; readonly model: string };
};

export const resolveWorkDrafter = ({ raw, chat }: Params): WorkDrafterChoice => {
  const connected = useAppStore
    .getState()
    .providers.filter((provider) => provider.connection === 'connected')
    .map((provider) => provider.id);
  return parseWorkDrafter({ raw }) ?? fallbackWorkDrafter({ chat, connected });
};
