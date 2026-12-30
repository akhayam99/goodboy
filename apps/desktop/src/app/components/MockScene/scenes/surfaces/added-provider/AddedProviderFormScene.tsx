import { useAppStore } from '../../../../../../store';
import { ConnectionsFrame } from '../../audit/ConnectionsFrame';
import { sceneParam } from '../../audit/sceneParams';
import { installSceneDatabase } from '../../sceneDatabase';
import { addedModelIds, sceneCountOf } from './addedProviderSeed';
import { everyPresetRows } from './everyPresetRows';

const seed = (): void => {
  const ids = addedModelIds({ count: sceneCountOf({ key: 'models', fallback: 5 }) });
  installSceneDatabase({
    fallback: ({ command }) => {
      if (command === 'acp_agent_probe') {
        return { kind: 'notFound' };
      }
      if (command !== 'custom_provider_probe') {
        return undefined;
      }
      return {
        kind: 'ok',
        host: 'llm.harborline.dev',
        models: ids.map((id) => ({ id })),
        total: sceneCountOf({ key: 'total', fallback: ids.length }),
        isKeyChecked: sceneParam({ key: 'key' }) !== 'unchecked',
      };
    },
  });
  useAppStore.setState({
    customProviders: [],
    ...(sceneParam({ key: 'added' }) === 'all' ? everyPresetRows() : {}),
    mailAccounts: [],
    loadMailAccounts: async () => undefined,
    calendarSources: [],
    loadCalendarSources: async () => undefined,
    checkTools: async () => undefined,
    refreshProviders: async () => undefined,
  });
};

export const AddedProviderFormScene = () => <ConnectionsFrame focus={null} seed={seed} />;
