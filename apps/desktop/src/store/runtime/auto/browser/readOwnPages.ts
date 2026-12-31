import type { Database } from '@goodboy/db';
import { listSessionPages } from '@goodboy/db/session-pages';
import type { SessionId } from '@goodboy/types';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

export const readOwnPages = async ({ db, sessionId }: Params): Promise<ReadonlyArray<string>> => {
  const pages = await listSessionPages({ db, sessionId });
  return pages.flatMap((address) => {
    const url = URL.canParse(address) ? new URL(address) : null;
    return url?.protocol === 'https:' ? [url.href] : [];
  });
};
