// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { brandId, type ReminderEntry, type ReminderId, type WorkspaceId } from '@goodboy/types';
import { RENAME_REQUEST_EVENT } from '../../../shared/utils/renameRequest';
import { snoozeTimesOf } from '../../calendar/reminders/snoozeTimesOf';
import type { ActionEnv } from '../types';
import { CAPTURE_LINE_KIND, type CaptureLineFacts } from './captureLine';
import { captureLineObjectKey } from './captureLineObjectKey';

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
    createdAt: 1,
  },
  isCurrentWorkspace,
  snooze: snoozeTimesOf({ now: 0 }),
});

const idsOf = ({ facts }: { readonly facts: CaptureLineFacts }): ReadonlyArray<string> =>
  CAPTURE_LINE_KIND.actions.filter((action) => action.when({ facts })).map((action) => action.id);

const envOf = (): ActionEnv => ({
  getState: vi.fn(),
  showToast: vi.fn(),
  copyText: async () => undefined,
  origin: 'menu',
  anchorKey: 'line-1',
  viewing: null,
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the capture line menu', () => {
  it('offers the five verbs on an open todo of this workspace', () => {
    expect(idsOf({ facts: factsOf({}) })).toEqual([
      'captureLine.snoozeHour',
      'captureLine.snoozeTomorrow',
      'captureLine.edit',
      'captureLine.startSession',
      'captureLine.delete',
    ]);
  });

  it('offers no snooze on a note or a done line, and no session on a note', () => {
    expect(idsOf({ facts: factsOf({ kind: 'note' }) })).toEqual([
      'captureLine.edit',
      'captureLine.delete',
    ]);
    expect(idsOf({ facts: factsOf({ doneAt: 5 }) })).toEqual([
      'captureLine.edit',
      'captureLine.startSession',
      'captureLine.delete',
    ]);
  });

  it('offers no session for a line of another workspace', () => {
    expect(idsOf({ facts: factsOf({ isCurrentWorkspace: false }) })).not.toContain(
      'captureLine.startSession',
    );
  });

  it('asks the row to edit through the rename request', async () => {
    const heard: Array<string> = [];
    window.addEventListener(RENAME_REQUEST_EVENT, (event) => {
      if (event instanceof CustomEvent) {
        heard.push(JSON.stringify(event.detail));
      }
    });
    const edit = CAPTURE_LINE_KIND.actions.find((action) => action.id === 'captureLine.edit');

    await edit?.run({ facts: factsOf({}), env: envOf(), choice: null });

    expect(heard).toEqual([
      JSON.stringify({
        objectKey: captureLineObjectKey({ entryId: brandId<ReminderId>({ value: 'line-1' }) }),
        anchorKey: 'line-1',
      }),
    ]);
  });

  it('marks the verbs that have an undo', () => {
    const undoable = CAPTURE_LINE_KIND.actions
      .filter((action) => action.isUndoable === true)
      .map((action) => action.id);

    expect(undoable).toEqual([
      'captureLine.snoozeHour',
      'captureLine.snoozeTomorrow',
      'captureLine.edit',
      'captureLine.delete',
    ]);
  });
});
