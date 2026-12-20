import type { SettingsFocus } from '../../settingsFocus';
import { MODELS_PAGE_SECTION, isModelsPage } from '../../isModelsPage';
import { appSectionOf } from '../../pages/appSections';
import { settingsPageKey, type SettingsGroup } from './settingsDirectory';

const GENERAL: SettingsFocus = { scope: 'app', section: 'general' };

const MOVED_TO_WORKSPACE: ReadonlySet<string> = new Set(['branches', 'security-findings']);

const RETIRED_SCOPES: ReadonlySet<string> = new Set(['providers', 'tools']);

type MovedParams = {
  readonly focus: SettingsFocus;
};

const withoutRetiredScope = ({ focus }: MovedParams): SettingsFocus => {
  const scope = String(focus.scope);
  if (!RETIRED_SCOPES.has(scope)) {
    return focus;
  }
  const provider: unknown = Reflect.get(focus, 'provider');
  if (scope === 'tools' || provider !== undefined) {
    return GENERAL;
  }
  const { section } = focus;
  return {
    scope: 'workspace',
    section: section !== undefined && isModelsPage({ section }) ? section : MODELS_PAGE_SECTION,
  };
};

const movedSettingsFocus = ({ focus }: MovedParams): SettingsFocus => {
  const current = withoutRetiredScope({ focus });
  const isMoved =
    current.scope === 'app' &&
    current.section !== undefined &&
    MOVED_TO_WORKSPACE.has(current.section);
  return isMoved ? { ...current, scope: 'workspace' } : current;
};

type ResolveParams = {
  readonly focus: SettingsFocus;
  readonly last: SettingsFocus | null;
  readonly groups: ReadonlyArray<SettingsGroup>;
};

export const resolveSettingsFocus = ({ focus, last, groups }: ResolveParams): SettingsFocus => {
  if (focus.scope !== 'home') {
    return movedSettingsFocus({ focus });
  }
  if (last === null || last.scope !== 'app') {
    return GENERAL;
  }
  const page: SettingsFocus = { scope: 'app', section: appSectionOf({ section: last.section }) };
  const key = settingsPageKey({ section: page.section });
  const exists = groups.some((group) => group.pages.some((entry) => entry.key === key));
  return exists ? page : GENERAL;
};
