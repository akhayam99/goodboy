import { ThemedScene } from '../../u37/ThemedScene';
import { StorageUsedScene } from './StorageUsedScene';

export const STORAGE_USED_SCENES = {
  'storage-used-dark': () => (
    <ThemedScene theme="dark">
      <StorageUsedScene />
    </ThemedScene>
  ),
  'storage-used-light': () => (
    <ThemedScene theme="light">
      <StorageUsedScene />
    </ThemedScene>
  ),
};
