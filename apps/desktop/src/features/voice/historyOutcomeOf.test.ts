import { describe, expect, it } from 'vitest';
import type { VoiceHistoryStep } from '@goodboy/types';
import { historyOutcomeOf } from './historyOutcomeOf';

type StepParams = Partial<VoiceHistoryStep> & {
  readonly index: number;
  readonly commandId: string;
};

const stepOf = ({ index, commandId, ...rest }: StepParams): VoiceHistoryStep => ({
  index,
  commandId,
  text: commandId,
  status: 'done',
  reason: null,
  touched: [{ kind: 'session', id: 'payments-api' }],
  inverse: null,
  ...rest,
});

const ARCHIVE_UNDONE = stepOf({ index: 1, commandId: 'session.archive', status: 'undone' });
const MERGE_DONE = stepOf({ index: 0, commandId: 'pullRequest.merge' });

describe('historyOutcomeOf', () => {
  it('says what cannot be undone once a plan is done', () => {
    const steps = [
      MERGE_DONE,
      stepOf({
        index: 1,
        commandId: 'session.archive',
        inverse: { commandId: 'session.restore', args: {} },
      }),
    ];
    expect(historyOutcomeOf({ status: 'done', steps })).toBe(
      '2 steps done · Merge cannot be undone',
    );
  });

  it('says what came back first, then what stays', () => {
    expect(historyOutcomeOf({ status: 'undone', steps: [MERGE_DONE, ARCHIVE_UNDONE] })).toBe(
      'Session restored · The merge stays',
    );
  });

  it('names only what came back when nothing lasting stays', () => {
    const opened = stepOf({
      index: 0,
      commandId: 'place.open',
      touched: [{ kind: 'place', id: 'calendar' }],
    });
    const theme = stepOf({ index: 1, commandId: 'theme.set', status: 'undone' });
    expect(historyOutcomeOf({ status: 'undone', steps: [opened, theme] })).toBe('Theme restored');
  });
});
