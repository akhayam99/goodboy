import { linkHostOf } from '../linkHostOf';

const APP_HOSTS: Readonly<Record<string, ReadonlyArray<string>>> = {
  zoom: ['zoom.us', 'zoom.com'],
  teams: ['teams.microsoft.com', 'teams.live.com'],
  slack: ['slack.com'],
  discord: ['discord.com', 'discord.gg'],
  facetime: ['facetime.apple.com'],
  webex: ['webex.com'],
};

type Params = {
  readonly link: string | null;
};

type HostParams = {
  readonly host: string;
  readonly suffix: string;
};

const isHostOf = ({ host, suffix }: HostParams): boolean =>
  host === suffix || host.endsWith(`.${suffix}`);

export const callAppOfLink = ({ link }: Params): string | null => {
  const host = link === null ? null : linkHostOf({ link });
  if (host === null) {
    return null;
  }
  const lowered = host.toLowerCase();
  const found = Object.entries(APP_HOSTS).find(([, hosts]) =>
    hosts.some((suffix) => isHostOf({ host: lowered, suffix })),
  );
  return found === undefined ? null : found[0];
};
