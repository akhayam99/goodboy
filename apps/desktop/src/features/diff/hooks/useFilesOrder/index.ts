import { useCallback, useState } from 'react';
import { STORAGE_KEYS, persistedPref } from '../../../../shared/lib/storage-keys';

type FilesOrderState = {
  readonly isByFolders: boolean;
  readonly toggleOrder: () => void;
};

const byFoldersPref = persistedPref<boolean>({
  key: STORAGE_KEYS.diffFilesByFolders,
  fallback: false,
  parse: () => true,
});

export const useFilesOrder = (): FilesOrderState => {
  const [isByFolders, setIsByFolders] = useState(byFoldersPref.read);
  const toggleOrder = useCallback((): void => {
    setIsByFolders(!isByFolders);
    if (isByFolders) {
      byFoldersPref.clear();
      return;
    }
    byFoldersPref.write(true);
  }, [isByFolders]);
  return { isByFolders, toggleOrder };
};
