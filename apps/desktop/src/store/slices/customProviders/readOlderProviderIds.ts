import { listSettingsWithPrefix } from '@goodboy/db';
import type { CustomProvider, CustomProviderId } from '@goodboy/types';
import { SETTING_MODEL_ROWS_PREFIX } from '../../../features/settings/settings';
import { tauriDatabase } from '../../../shared/lib/db';
import { modelRowsKey } from './modelRowsKey';

type Params = {
  readonly providers: ReadonlyArray<CustomProvider>;
};

export const readOlderProviderIds = async ({
  providers,
}: Params): Promise<ReadonlyArray<CustomProviderId>> => {
  const marks = await listSettingsWithPrefix(tauriDatabase, SETTING_MODEL_ROWS_PREFIX);
  const marked = new Set(marks.map((mark) => mark.key));
  return providers.map((provider) => provider.id).filter((id) => !marked.has(modelRowsKey({ id })));
};
