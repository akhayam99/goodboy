import { threadRowsOf } from '../../../resolve/reviewRows';
import type { AppStore } from '../../../../store/store';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

type PathParams = {
  readonly path: string | null;
};

const LABEL_LENGTH = 120;

const pathPartsOf = ({ path }: PathParams): ReadonlyArray<string> => {
  if (path === null) {
    return [];
  }
  const name = path.split('/').at(-1) ?? path;
  return name === path ? [path] : [path, name];
};

export const reviewThreadEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  state.sessions
    .filter((session) => session.deletedAt == null)
    .flatMap((session) =>
      threadRowsOf({ state, sessionId: session.id }).map((row): IndexEntry => {
        const note = row.reviewerNote;
        const head = row.commentThread?.head ?? null;
        const body = note?.body ?? head?.body ?? row.thread.question ?? '';
        const path = note?.path ?? head?.path ?? null;
        const author = note?.author ?? head?.author ?? null;
        return {
          value: row.thread.threadId,
          label: body.slice(0, LABEL_LENGTH),
          secondary: [...pathPartsOf({ path }), ...(author === null ? [] : [author])],
          detail: note?.location ?? path,
          sessionId: session.id,
          projectId: null,
          activityAt: row.thread.updatedAt,
        };
      }),
    );
