import { useAppStore } from '../../../../../../store';
import { ConnectionsFrame } from '../../audit/ConnectionsFrame';
import { sceneParam } from '../../audit/sceneParams';
import { installSceneDatabase } from '../../sceneDatabase';
import { addedModelIds, sceneCountOf } from './addedProviderSeed';

const seed = (): void => {
  const ids = addedModelIds({ count: sceneCountOf({ key: 'models', fallback: 5 }) });
  installSceneDatabase({
    fallback: ({ command }) =>
      command === 'custom_provider_probe'
        ? {
            kind: 'ok',
            host: 'llm.harborline.dev',
            models: ids.map((id) => ({ id })),
            total: sceneCountOf({ key: 'total', fallback: ids.length }),
            isKeyChecked: sceneParam({ key: 'key' }) !== 'unchecked',
          }
        : undefined,
  });
  useAppStore.setState({
    customProviders: [],
    mailAccounts: [],
    loadMailAccounts: async () => undefined,
    calendarSources: [],
    loadCalendarSources: async () => undefined,
    checkTools: async () => undefined,
    refreshProviders: async () => undefined,
  });
};

export const AddedProviderFormScene = () => <ConnectionsFrame focus={null} seed={seed} />;
