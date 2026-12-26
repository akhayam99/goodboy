import type { ConnectRight } from './connectRight';

type ConnectRights = {
  readonly rights: ReadonlyArray<ConnectRight>;
  readonly sourceUrl: string;
};

export type ConnectSource = {
  readonly pageUrl: string;
  readonly pageSourceUrl: string;
  readonly read: ConnectRights;
  readonly write: ConnectRights | null;
};
