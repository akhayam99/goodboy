import type { MeetingId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { reportActionsOf } from './reportActionsOf';
import type { ReportAction } from './reportTypes';

type Params = {
  readonly state: AppStore;
};

export type OpenReportAction = {
  readonly key: string;
  readonly meetingId: MeetingId;
  readonly action: ReportAction;
};

export const openReportActions = ({ state }: Params): ReadonlyArray<OpenReportAction> => {
  const page = state.meetingPage;
  if (page?.status !== 'ready' || page.detail.report === null) {
    return [];
  }
  return reportActionsOf({ json: page.detail.report.actionsJson }).map((action) => ({
    key: `${page.meetingId}|${action.text}`,
    meetingId: page.meetingId,
    action,
  }));
};
