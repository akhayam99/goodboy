import { openReportActions } from '../../../meetings/report/openReportActions';
import type { AppStore } from '../../../../store/store';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const reportActionEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  openReportActions({ state }).map(({ key, action }): IndexEntry => ({
    value: key,
    label: action.text,
    secondary: action.owner === null ? [] : [action.owner],
    detail: action.owner,
    sessionId: null,
    projectId: null,
    activityAt: 0,
  }));
