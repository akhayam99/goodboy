import { SETTING_ROWS, type SettingRow } from './settingRows';
import { offeredOnly } from '../../shared/platform/offeredOnly';

type Params = {
  readonly hasWorkspace: boolean;
};

export const availableSettingRows = ({ hasWorkspace }: Params): ReadonlyArray<SettingRow> =>
  offeredOnly({ entries: SETTING_ROWS }).filter((row) => hasWorkspace || row.page.scope === 'app');
