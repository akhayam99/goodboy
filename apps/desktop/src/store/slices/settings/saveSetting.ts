import { setSetting as dbSetSetting } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { noteSetting } from './noteSetting';
import type { GetFn, SetFn } from './types';

export const saveSetting = (set: SetFn, get: GetFn) => {
  return async (key: string, value: string) => {
    await dbSetSetting(tauriDatabase, key, value);
    noteSetting({ set, get, key, value });
  };
};
