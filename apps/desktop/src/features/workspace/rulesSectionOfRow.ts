import { SETTING_ROWS } from '../settings/settingRows';
import type { RulesSection } from './rulesSection';

type Params = {
  readonly row: string | null | undefined;
};

export const rulesSectionOfRow = ({ row }: Params): RulesSection | null => {
  const page = SETTING_ROWS.find((entry) => entry.key === row)?.page;
  return page?.scope === 'workspace' ? page.section : null;
};
