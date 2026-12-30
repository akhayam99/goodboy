import { rulesSectionEntryOf } from '../workspace/rulesSection';
import { WORKSPACE_TABS } from '../workspace/workspaceTab';
import { APP_SECTIONS, appSectionOf } from './pages/appSections';
import type { SettingRow } from './settingRows';

type Params = {
  readonly row: SettingRow;
};

const ALSO_IN: Readonly<Record<string, string>> = { attribution: 'Also drafts in Team' };

const pageLabelOf = ({ row }: Params): string => {
  const { page } = row;
  if (page.scope === 'app') {
    const id = appSectionOf({ section: page.section });
    return APP_SECTIONS.find((entry) => entry.id === id)?.label ?? id;
  }
  if (page.tab === 'rules') {
    return rulesSectionEntryOf({ section: page.section }).label;
  }
  return WORKSPACE_TABS.find((entry) => entry.value === page.tab)?.label ?? page.tab;
};

export const settingRowPlace = ({ row }: Params): string => {
  const parts = [pageLabelOf({ row }), row.band, ALSO_IN[row.key]];
  return parts.filter((part) => part != null).join(' · ');
};
