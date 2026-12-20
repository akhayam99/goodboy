import { SETTING_ROWS, type SettingRow } from './settingRows';

type Params = {
  readonly hasWorkspace: boolean;
};

export const availableSettingRows = ({ hasWorkspace }: Params): ReadonlyArray<SettingRow> =>
  SETTING_ROWS.filter((row) => hasWorkspace || row.page.scope === 'app');
