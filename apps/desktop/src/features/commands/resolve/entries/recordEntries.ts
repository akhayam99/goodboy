import type { AppStore } from '../../../../store/store';
import { recordSessionId } from '../../../inbox/recordSessionId';
import { activityOf } from '../activityOf';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const recordEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  Object.values(state.inboxRecordIndex)
    .flat()
    .map((record): IndexEntry => ({
      value: record.key,
      label: record.title,
      secondary: [record.identifier, record.context].filter((text) => text.length > 0),
      detail: record.identifier,
      sessionId: recordSessionId({ record }),
      projectId: record.projectIds?.[0] ?? null,
      activityAt: activityOf({ iso: record.updatedAt }),
      isLive: record.state !== 'done',
    }));
