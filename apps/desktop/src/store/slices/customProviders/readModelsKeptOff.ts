import { modelsOffByOldRule } from '@goodboy/core/providers';
import { getSetting, insertSettingIfAbsent } from '@goodboy/db';
import type { CustomProvider, ModelKey } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { SETTING_ADDED_MODELS_KEPT_OFF } from '../../../features/settings/settings';
import { tauriDatabase } from '../../../shared/lib/db';

type Params = {
  readonly providers: ReadonlyArray<CustomProvider>;
};

type ParseParams = {
  readonly raw: string;
};

const parseKeys = ({ raw }: ParseParams): ReadonlyArray<ModelKey> => {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error('the saved list is not a list');
  }
  return parsed.filter((key): key is string => typeof key === 'string');
};

export const readModelsKeptOff = async ({
  providers,
}: Params): Promise<ReadonlyArray<ModelKey>> => {
  const db = tauriDatabase;
  const key = SETTING_ADDED_MODELS_KEPT_OFF;
  const keptOff = modelsOffByOldRule({ providers });
  try {
    const saved = await getSetting(db, key);
    if (saved !== null) {
      return parseKeys({ raw: saved });
    }
    const isWritten = await insertSettingIfAbsent({ db, key, value: JSON.stringify(keptOff) });
    if (isWritten) {
      return keptOff;
    }
    const written = await getSetting(db, key);
    return written === null ? keptOff : parseKeys({ raw: written });
  } catch (error) {
    console.warn(`[providers] models kept off not read or saved: ${formatError(error)}`);
    return keptOff;
  }
};
