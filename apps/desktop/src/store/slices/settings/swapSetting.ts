import { insertSettingIfAbsent, replaceSettingIfUnchanged } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import type { SliceDeps } from '../../slice-types';
import { noteSetting } from './noteSetting';

type Params = {
  readonly key: string;
  readonly expected: string | null;
  readonly value: string;
};

export const swapSetting = ({ set, get }: SliceDeps) => {
  return async ({ key, expected, value }: Params): Promise<boolean> => {
    const db = tauriDatabase;
    const isWritten =
      expected === null
        ? await insertSettingIfAbsent({ db, key, value })
        : await replaceSettingIfUnchanged(db, { key, expected, value });
    if (isWritten) {
      noteSetting({ set, get, key, value });
    }
    return isWritten;
  };
};
