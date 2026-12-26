import { CONCEPT_ICONS } from '../../shared/components/conceptIcons';
import { NAMES, formerNamesOf } from '../../shared/utils/names';
import { ACCOUNT_WORDS } from '../../shared/navigation/accountWords';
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

type RowParams = {
  readonly hasWorkspace: boolean;
  readonly open: (focus: SettingsFocus) => void;
  readonly openWorkspace: (params: WorkspaceOpenParams) => void;
};

type PagePlacesParams = {
  readonly openWorkspace: (params: WorkspaceOpenParams) => void;
};

type Params = RowParams & {
  readonly groups: ReadonlyArray<SettingsGroup>;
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
  secondary: [NAMES.providers, 'Integrations', ...ACCOUNT_WORDS],
  run: () => openConnection({ focus: null }),
};

type FlowEntryParams = PagePlacesParams & {
  readonly flow: SettingsFlow;
  readonly label: string;
  readonly icon: PaletteEntry['icon'];
};

const flowEntry = ({ flow, label, icon, openWorkspace }: FlowEntryParams): PaletteEntry => ({
  key: `setting:workspace:flow:${flow}`,
  label,
  kind: 'setting',
  group: 'action',
  icon,
  tag: 'Settings',
  run: () => openWorkspace({ section: 'initiative', flow }),
});

export const SETTING_ROW_KEY_PREFIX = 'setting:row:';

const rowEntries = ({
  hasWorkspace,
  open,
  openWorkspace,
}: RowParams): ReadonlyArray<PaletteEntry> =>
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
      secondary: [
        ...row.formerNames,
        ...row.words,
        row.help,
        ...(row.band === null ? [] : [row.band]),
      ],
      run: () =>
        page.scope === 'app'
          ? open({ ...page, row: row.key })
          : openWorkspace({ section: page.section ?? page.tab, row: row.key }),
    };
  });

const workspacePageEntries = ({ openWorkspace }: PagePlacesParams): ReadonlyArray<PaletteEntry> =>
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

export const settingsPaletteEntries = ({
  groups,
  open,
  openWorkspace,
  hasWorkspace,
}: Params): ReadonlyArray<PaletteEntry> => {
  const rows = rowEntries({ hasWorkspace, open, openWorkspace });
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
