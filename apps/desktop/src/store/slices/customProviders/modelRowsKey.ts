import type { CustomProviderId } from '@goodboy/types';
import { SETTING_MODEL_ROWS_PREFIX } from '../../../features/settings/settings';

type Params = {
  readonly id: CustomProviderId;
};

export const modelRowsKey = ({ id }: Params): string => `${SETTING_MODEL_ROWS_PREFIX}${id}`;
