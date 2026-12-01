import type { CallPresenceFamily } from '@goodboy/types';
import { linkHostOf } from '../linkHostOf';
import type { ChipCall } from './callChipTypes';

const APP_HOSTS: Readonly<Record<string, ReadonlyArray<string>>> = {
  zoom: ['zoom.us', 'zoom.com'],
  teams: ['teams.microsoft.com', 'teams.live.com'],
  slack: ['slack.com'],
  discord: ['discord.com', 'discord.gg'],
  facetime: ['facetime.apple.com'],
  webex: ['webex.com'],
};

type Params = {
  readonly call: ChipCall;
  readonly family: CallPresenceFamily;
};

type HostParams = {
  readonly host: string;
  readonly suffix: string;
};

const isHostOf = ({ host, suffix }: HostParams): boolean =>
  host === suffix || host.endsWith(`.${suffix}`);

export const isCallOfFamily = ({ call, family }: Params): boolean => {
  if (family.kind === 'browser') {
    return true;
  }
  const host = call.link === null ? null : linkHostOf({ link: call.link });
  if (host === null) {
    return false;
  }
  const hosts = APP_HOSTS[family.family] ?? [];
  return hosts.some((suffix) => isHostOf({ host: host.toLowerCase(), suffix }));
};
