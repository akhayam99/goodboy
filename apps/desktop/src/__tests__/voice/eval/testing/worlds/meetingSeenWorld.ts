import { seedMeetingText } from '../../../../../../../../packages/db/src/test-helpers/meeting-seeds';
import { connectedAnthropicState, storySqlite } from '../../../../../store/storyHarness';
import type { EvalCase } from '../../voiceEvalTypes';
import type { CaseWorld } from './caseWorld';

type Params = {
  readonly evalCase: EvalCase;
};

const CASE_PREFIX = 'meetings-';
const OFF_PREFIX = 'meetings-off-';
const SETTING = 'voice.readsMeetings';
const DAY_MS = 86_400_000;
const DECISION = 'Ship the payout export on Friday';

const seedMeetings = async (): Promise<void> => {
  const db = storySqlite();
  await db.execute('DELETE FROM meetings');
  await seedMeetingText({
    db,
    id: 'harborline-weekly',
    title: 'Harborline weekly',
    startAt: Date.now() - DAY_MS,
    lines: [
      { text: 'Shall we ship the payout export on Friday?', speaker: '1' },
      { text: 'Dana here, the audit comes first, then the export.', speaker: '2' },
    ],
    report: {
      summary: 'The team planned the payout export.',
      sections: [
        { kind: 'summary', text: 'The team planned the payout export.' },
        { kind: 'decisions', items: [{ text: DECISION, owner: 'Dana', when: null }] },
      ],
    },
  });
  await seedMeetingText({
    db,
    id: 'northwind-planning',
    title: 'Northwind planning',
    startAt: Date.now() - 2 * DAY_MS,
    lines: [{ text: 'We hire a designer for notify-relay in March.', speaker: '1' }],
  });
};

export const meetingSeenWorld = ({ evalCase }: Params): CaseWorld | null => {
  if (!evalCase.id.startsWith(CASE_PREFIX)) {
    return null;
  }
  const isOn = !evalCase.id.startsWith(OFF_PREFIX);
  const consent = JSON.stringify({ isOn, allowed: ['anthropic'], refused: [] });
  return {
    state: {
      ...connectedAnthropicState(),
      loadSetting: async (key) => (key === SETTING ? consent : null),
      settings: { [SETTING]: consent },
    },
    invoke: {},
    warm: seedMeetings,
  };
};
