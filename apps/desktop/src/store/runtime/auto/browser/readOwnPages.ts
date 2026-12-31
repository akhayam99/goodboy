import type { Database } from '@goodboy/db';
import { listSessionPages } from '@goodboy/db/session-pages';
import type { SessionId } from '@goodboy/types';
import { remoteHostNameOf } from '../../../../shared/lib/remoteHostNameOf';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

export type OwnPages = Readonly<{
  pages: ReadonlyArray<string>;
  sites: ReadonlyArray<string>;
}>;

type AddressParams = {
  readonly address: string;
};

const webAddressOf = ({ address }: AddressParams): ReadonlyArray<URL> => {
  const url = URL.canParse(address) ? new URL(address) : null;
  return url?.protocol === 'https:' ? [url] : [];
};

export const readOwnPages = async ({ db, sessionId }: Params): Promise<OwnPages> => {
  const { pages, remotes } = await listSessionPages({ db, sessionId });
  const urls = pages.flatMap((address) => webAddressOf({ address }));
  const hosts = remotes.flatMap((url) => remoteHostNameOf({ url }) ?? []);
  return {
    pages: urls.map(({ href }) => href),
    sites: [
      ...new Set([...urls.map(({ origin }) => origin), ...hosts.map((host) => `https://${host}`)]),
    ],
  };
};
