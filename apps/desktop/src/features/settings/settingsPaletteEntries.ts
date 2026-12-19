import { CONCEPT_ICONS } from '../../shared/components/conceptIcons';
import { NAMES, formerNamesOf } from '../../shared/utils/names';
import { openConnection } from '../connections/openConnection';
import type { PaletteEntry } from '../palette/types';
import { WORKSPACE_SEARCH_PLACES } from '../workspace/workspaceSearchPlaces';
import type { SettingsGroup } from './components/SettingsStudio/settingsDirectory';
import { availableSettingRows } from './availableSettingRows';
import { settingRowPlace } from './settingRowPlace';
import type { SettingsFlow, SettingsFocus } from './settingsFocus';

export type WorkspaceOpenParams = {
  readonly section: string;
  readonly row?: string;
  readonly flow?: SettingsFlow;
};

type Params = {
  readonly groups: ReadonlyArray<SettingsGroup>;
  readonly hasWorkspace: boolean;
  readonly open: (focus: SettingsFocus) => void;
  readonly openWorkspace: (params: WorkspaceOpenParams) => void;
};

const PREFIX: Readonly<Record<SettingsGroup['scope'], string>> = {
  app: 'Settings',
};

const WORKSPACE_PREFIX = 'Workspace settings';

export const CONNECTIONS_SETTING_KEY = 'setting:connections';

const connectionsEntry: PaletteEntry = {
  key: CONNECTIONS_SETTING_KEY,
  label: `Go to ${NAMES.accounts}`,
  kind: 'setting',
  group: 'action',
  icon: CONCEPT_ICONS.connections,
  tag: 'Settings',
  secondary: [NAMES.providers, 'Integrations'],
  run: () => openConnection({ focus: null }),
};

const flowEntry = ({
  flow,
  label,
  icon,
  openWorkspace,
}: {
  readonly flow: SettingsFlow;
  readonly label: string;
  readonly icon: PaletteEntry['icon'];
  readonly openWorkspace: Params['openWorkspace'];
}): PaletteEntry => ({
  key: `setting:workspace:flow:${flow}`,
  label,
  kind: 'setting',
  group: 'action',
  icon,
  tag: 'Settings',
  run: () => openWorkspace({ section: 'projects', flow }),
});

export const SETTING_ROW_KEY_PREFIX = 'setting:row:';

const rowEntries = ({
  hasWorkspace,
  open,
  openWorkspace,
}: Omit<Params, 'groups'>): ReadonlyArray<PaletteEntry> =>
  availableSettingRows({ hasWorkspace }).map((row): PaletteEntry => {
    const { page } = row;
    return {
      key: `${SETTING_ROW_KEY_PREFIX}${row.key}`,
      label: row.label,
      kind: 'setting',
      group: 'action',
      icon: CONCEPT_ICONS[page.scope === 'app' ? 'settings' : 'workspace'],
      tag: 'Setting',
      detail: settingRowPlace({ row }),
      secondary: [...row.formerNames, row.help, ...(row.band === null ? [] : [row.band])],
      run: () =>
        page.scope === 'app'
          ? open({ ...page, row: row.key })
          : openWorkspace({ section: page.section ?? page.tab, row: row.key }),
    };
  });

const workspacePageEntries = ({
  openWorkspace,
}: Pick<Params, 'openWorkspace'>): ReadonlyArray<PaletteEntry> =>
  WORKSPACE_SEARCH_PLACES.map((place): PaletteEntry => ({
    key: `setting:workspace:${place.section}`,
    label: `${WORKSPACE_PREFIX}: ${place.label}`,
    kind: 'setting',
    group: 'action',
    icon: CONCEPT_ICONS.workspace,
    tag: 'Settings',
    secondary: place.aliases,
    run: () => openWorkspace({ section: place.section }),
  }));

export const settingsPaletteEntries = (params: Params): ReadonlyArray<PaletteEntry> => {
  const { groups, open, openWorkspace, hasWorkspace } = params;
  const rows = rowEntries(params);
  const pages = groups.flatMap((group) =>
    group.pages.map((page): PaletteEntry => ({
      key: `setting:${page.key}`,
      label: page.label === group.label ? page.label : `${PREFIX[group.scope]}: ${page.label}`,
      kind: 'setting',
      group: 'action',
      icon: CONCEPT_ICONS[group.concept],
      tag: 'Settings',
      secondary: [...formerNamesOf(page.label), ...(page.searchAliases ?? [])],
      run: () => open({ ...page.target }),
    })),
  );
  if (!hasWorkspace) {
    return [...rows, connectionsEntry, ...pages];
  }
  return [
    ...rows,
    flowEntry({
      flow: 'copy',
      label: 'Copy settings from another workspace',
      icon: CONCEPT_ICONS.workspace,
      openWorkspace,
    }),
    flowEntry({
      flow: 'restore',
      label: 'Restore workspace defaults',
      icon: CONCEPT_ICONS.refresh,
      openWorkspace,
    }),
    connectionsEntry,
    ...workspacePageEntries({ openWorkspace }),
    ...pages,
  ];
};
