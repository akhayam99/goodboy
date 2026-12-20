export type SettingsStudioScope = 'home' | 'app' | 'workspace';

export type SettingsPageScope = 'app';

export type SettingsFlow = 'copy' | 'restore';

export type SettingsFocus = {
  readonly scope: SettingsStudioScope;
  readonly section?: string;
  readonly row?: string;
};

export type SettingsScopeChange = {
  readonly scope: SettingsStudioScope;
  readonly section?: string;
};
