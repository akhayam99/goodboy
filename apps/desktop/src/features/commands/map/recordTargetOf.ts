import type { RecordActionTarget } from '../../actions/types';
import { indexedRecordOf } from '../../inbox/indexedRecordOf';
import { openInboxStudio } from '../../inbox/openInboxStudio';
import { recordSessionId } from '../../inbox/recordSessionId';
import { integrationLabel } from '../../../shared/utils/integrationLabel';
import type { AppStore } from '../../../store/store';
import { recordStarredOf } from './recordStarredOf';

type Params = {
  readonly state: AppStore;
  readonly recordKey: string;
};

export const recordTargetOf = ({ state, recordKey }: Params): RecordActionTarget | null => {
  const indexed = indexedRecordOf({ state, recordKey });
  if (indexed === null) {
    return null;
  }
  const { workspaceId, record } = indexed;
  return {
    kind: 'record',
    facts: {
      identifier: record.identifier,
      title: record.title,
      url: record.url,
      providerLabel: integrationLabel({ provider: record.provider }),
      sessionId: recordSessionId({ record }),
      isStarred: recordStarredOf({ state, workspaceId, record }),
      onOpen: () =>
        openInboxStudio({
          focus: { provider: null, kind: null, recordKey: record.key, sessionId: null },
          workspaceId,
        }),
      launchLabel: null,
      onLaunch: null,
      onToggleStar: null,
      onRefresh: null,
      verbs: [],
      sessionVerbs: [],
      destructive: [],
    },
  };
};
