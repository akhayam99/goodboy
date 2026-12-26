import type { ProviderId } from '@goodboy/types';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../../../../store/store';
import { STORY_SESSION_ID } from './storySessionId';

type Params = {
  readonly state: AppStore;
};

type StoryProviders = Readonly<{
  first: ProviderId;
  next: ProviderId;
}>;

const ORDER = ['anthropic', 'codex', 'cursor'] as const satisfies ReadonlyArray<ProviderId>;

export const storyProvidersOf = ({ state }: Params): StoryProviders => {
  const picked = sessionById(state.sessions, STORY_SESSION_ID)?.providerPreference.defaultProvider;
  const first = ORDER.find((provider) => provider === picked) ?? 'anthropic';
  const connected = ORDER.filter(
    (provider) =>
      provider !== first &&
      state.providers.some(({ id, connection }) => id === provider && connection === 'connected'),
  );
  return { first, next: connected[0] ?? (first === 'codex' ? 'anthropic' : 'codex') };
};
