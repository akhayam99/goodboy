import { persistedPref, STORAGE_KEYS } from '../../shared/lib/storage-keys';

const SHOWN = '1';

export const callNoticeMemo = persistedPref<boolean>({
  key: STORAGE_KEYS.callNoticeShown,
  parse: () => true,
  fallback: false,
  serialize: () => SHOWN,
});
