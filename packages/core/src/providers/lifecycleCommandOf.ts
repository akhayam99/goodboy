import type {
  ProviderActionCommand,
  ProviderId,
  ProviderLifecycleAction,
  ProviderLifecycleCommands,
  ProviderPlatform,
} from '@goodboy/types';
import { PROVIDER_LIFECYCLE_COMMANDS } from './provider-commands';

export type LifecycleCommand =
  | { readonly kind: 'run'; readonly command: string }
  | { readonly kind: 'unavailable'; readonly docsUrl: string }
  | { readonly kind: 'missing' };

type Params = {
  readonly id: ProviderId;
  readonly action: ProviderLifecycleAction;
  readonly platform: ProviderPlatform;
};

type EntryParams = {
  readonly entry: ProviderLifecycleCommands;
  readonly action: ProviderLifecycleAction;
};

const actionCommandOf = ({ entry, action }: EntryParams): ProviderActionCommand | undefined => {
  if (action === 'install') {
    return entry.install;
  }
  if (action === 'update') {
    return entry.update ?? entry.install;
  }
  return entry[action];
};

export const lifecycleCommandOf = ({ id, action, platform }: Params): LifecycleCommand => {
  const entry = PROVIDER_LIFECYCLE_COMMANDS[id];
  if (entry === undefined) {
    return { kind: 'missing' };
  }
  const command = actionCommandOf({ entry, action });
  if (command === undefined) {
    return { kind: 'missing' };
  }
  const picked = typeof command === 'string' ? command : command[platform];
  if (picked === null) {
    return { kind: 'unavailable', docsUrl: entry.docsUrl };
  }
  return { kind: 'run', command: picked };
};
