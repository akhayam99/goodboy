export type ProviderLifecycleAction = 'install' | 'login' | 'logout' | 'update';

export type ProviderPlatform = 'darwin' | 'linux' | 'win32';

export type ProviderPlatformCommands = {
  readonly darwin: string;
  readonly linux: string;
  readonly win32: string | null;
};

export type ProviderActionCommand = string | ProviderPlatformCommands;

export type ProviderLifecycleCommands = {
  readonly installSourceUrl: string;
  readonly install: ProviderPlatformCommands;
  readonly update?: ProviderPlatformCommands;
  readonly login?: ProviderActionCommand;
  readonly logout?: ProviderActionCommand;
};
