import { brandId, type ProjectId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { SettingsFrame } from '../../audit/SettingsFrame';
import { seedStorageScene } from '../../brand/StorageScene';

const EXPORTS_ID = brandId<ProjectId>({ value: 'mock-settings-ledger-exports' });

const seedUsedFolder = (): void => {
  seedStorageScene();
  const { storageFolders, projects } = useAppStore.getState();
  const [used, ...rest] = storageFolders;
  const [first] = projects;
  if (used === undefined || used.facts === null || first === undefined) {
    return;
  }
  useAppStore.setState({
    projects: [
      ...projects,
      { ...first, id: EXPORTS_ID, name: 'ledger-exports', rootPath: used.path },
    ],
    storageFolders: [
      {
        ...used,
        origin: 'ledger',
        why: 'deleted-session',
        facts: { ...used.facts, reasons: ['used-by-project'], verdict: 'unavailable' },
      },
      ...rest,
    ],
    storageFocus: { filter: 'in-use' },
  });
};

export const StorageUsedScene = () => (
  <SettingsFrame focus={{ scope: 'app', section: 'storage' }} seed={seedUsedFolder} />
);
