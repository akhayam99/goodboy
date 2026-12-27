import type { ConnectNeed } from './connectNeed';
import { CONNECT_SOURCES } from './connectSources';

type Params = {
  readonly host: string;
  readonly need: ConnectNeed;
};

export const gitlabTokenPageOf = ({ host, need }: Params): string => {
  const source = CONNECT_SOURCES.gitlab;
  const scopes = source[need].rights.map((right) => right.id).join(',');
  return `${host}${source.pageUrl}?name=Goodboy&scopes=${scopes}`;
};
