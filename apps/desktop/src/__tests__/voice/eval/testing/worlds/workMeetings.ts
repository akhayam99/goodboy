import { brandId, type MeetingReportId } from '@goodboy/types';
import type { WorldBuilder } from './caseWorld';
import { workCaseWorld } from './workCaseWorld';
import { workMeetingList } from './workMeetingList';

const ACTIONS = [
  { text: 'Mandare la nota a Cascadia', owner: 'Robin Hale' },
  { text: 'Export the Acme payouts', owner: 'Robin Hale' },
  { text: 'Update the payments-api runbook', owner: null },
];

export const workMeetings: WorldBuilder = ({ evalCase, commandId }) => {
  if (!commandId.startsWith('meeting.') && !commandId.startsWith('reportAction.')) {
    return null;
  }
  const [open] = workMeetingList;
  if (open === undefined) {
    return null;
  }
  const actions = evalCase.said.includes('this action item') ? ACTIONS.slice(1, 2) : ACTIONS;
  return workCaseWorld({
    state: {
      meetingsList: workMeetingList,
      meetingPage: {
        status: 'ready',
        meetingId: open.meeting.id,
        detail: {
          state: open,
          notes: [],
          lines: [],
          speakers: [],
          captures: [],
          report: {
            id: brandId<MeetingReportId>({ value: 'report-acme' }),
            meetingId: open.meeting.id,
            provider: 'anthropic',
            model: 'default',
            wordsSent: 900,
            summary: 'Acme asked for the payout export.',
            decisionsJson: '[]',
            actionsJson: JSON.stringify(actions),
            ask: '',
            sectionsJson: '[]',
            createdAt: open.meeting.endAt,
            updatedAt: open.meeting.endAt,
          },
        },
      },
    },
  });
};
