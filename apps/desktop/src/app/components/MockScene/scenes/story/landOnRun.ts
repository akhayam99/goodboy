import type { ProviderId, Session } from '@goodboy/types';
import type { StartSessionFromDraftParams } from '../../../../../store/slices/sessionDraft/startSessionFromDraft';
import { useAppStore } from '../../../../../store';
import { installStoryFlow } from '../../demo/director/installStoryFlow';
import { seedStoryPerson } from './seedStoryPerson';
import { STORY_SESSION_ID } from './storySessionId';
import { seedStoryWorld } from './storyWorld';

type Params = {
  readonly picked: ProviderId | null;
  readonly start: StartSessionFromDraftParams;
};

export const landOnRun = async ({ picked, start }: Params): Promise<Session> => {
  const initial = useAppStore.getInitialState();
  const ready = useAppStore.getState();
  useAppStore.setState({
    probeAgent: initial.probeAgent,
    refreshProviders: initial.refreshProviders,
    connectProvider: initial.connectProvider,
    cancelProviderConnect: initial.cancelProviderConnect,
    setCurrentWorkspace: initial.setCurrentWorkspace,
    startSessionFromDraft: initial.startSessionFromDraft,
    openSessionDraft: initial.openSessionDraft,
  });
  seedStoryWorld({ stage: 'tasks' });
  useAppStore.setState({ providers: ready.providers });
  seedStoryPerson();
  installStoryFlow({ store: useAppStore });
  const session = await useAppStore.getState().startSessionFromDraft(start);
  if (picked === null) {
    return session;
  }
  const led: Session = {
    ...session,
    providerPreference: { ...session.providerPreference, defaultProvider: picked },
  };
  useAppStore.setState((state) => ({
    sessions: state.sessions.map((entry) => (entry.id === STORY_SESSION_ID ? led : entry)),
  }));
  return led;
};
