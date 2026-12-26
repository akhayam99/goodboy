import { describe, expect, it } from 'vitest';
import { brandId, type ReminderEntry, type ReminderId, type WorkspaceId } from '@goodboy/types';
import { snoozeTimesOf } from '../../calendar/reminders/snoozeTimesOf';
import { CAPTURE_LINE_KIND, type CaptureLineFacts } from './captureLine';

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });

type FactsParams = {
  readonly kind?: ReminderEntry['kind'];
  readonly doneAt?: number | null;
  readonly isCurrentWorkspace?: boolean;
};

const factsOf = ({
  kind = 'todo',
  doneAt = null,
  isCurrentWorkspace = true,
}: FactsParams): CaptureLineFacts => ({
  entry: {
    id: brandId<ReminderId>({ value: 'line-1' }),
    workspaceId: HARBORLINE,
    kind,
    text: 'Review payments-api',
    body: '',
    trigger: kind === 'reminder' ? 'time' : 'none',
    dueAt: null,
    offsetMs: null,
    target: null,
    meetingId: null,
    repoPath: null,
    snoozedUntil: null,
    doneAt,
    repeatRule: null,
    createdAt: 1,
  },
  isCurrentWorkspace,
  snooze: snoozeTimesOf({ now: 0 }),
});

const idsOf = ({ facts }: { readonly facts: CaptureLineFacts }): ReadonlyArray<string> =>
  CAPTURE_LINE_KIND.actions.filter((action) => action.when({ facts })).map((action) => action.id);

const ALL_VERBS = [
  'captureLine.snoozeHour',
  'captureLine.snoozeTomorrow',
  'captureLine.open',
  'captureLine.done',
  'captureLine.startSession',
  'captureLine.delete',
];

describe('the menu of a note', () => {
  it.each(['todo', 'reminder', 'note'] as const)('offers the same verbs on a %s', (kind) => {
    expect(idsOf({ facts: factsOf({ kind }) })).toEqual(ALL_VERBS);
  });

  it('offers no reminder on a line that is done', () => {
    expect(idsOf({ facts: factsOf({ doneAt: 5 }) })).toEqual([
      'captureLine.open',
      'captureLine.done',
      'captureLine.startSession',
      'captureLine.delete',
    ]);
  });

  it('offers no session for a line of another workspace', () => {
    expect(idsOf({ facts: factsOf({ isCurrentWorkspace: false }) })).not.toContain(
      'captureLine.startSession',
    );
  });

  it('marks the verbs that have an undo', () => {
    const undoable = CAPTURE_LINE_KIND.actions
      .filter((action) => action.isUndoable === true)
      .map((action) => action.id);

    expect(undoable).toEqual([
      'captureLine.snoozeHour',
      'captureLine.snoozeTomorrow',
      'captureLine.done',
      'captureLine.stopRepeat',
      'captureLine.delete',
    ]);
  });
});
