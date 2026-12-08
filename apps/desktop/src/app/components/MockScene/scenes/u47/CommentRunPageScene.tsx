import { useEffect } from 'react';
import { brandId, type MountId } from '@goodboy/types';
import { noteThreadId } from '../../../../../features/resolve/notes/noteThread';
import { openReviewCommentHere } from '../../../../../features/resolve/openReviewCommentHere';
import { useAppStore } from '../../../../../store';
import { NOTE_IDS, resolveNotesFor, type NotePlace } from '../resolveNotesSeed';
import { RunPageScene } from '../surfaces/run-page/RunPageScene';
import {
  AUTO_ROOT_ID,
  AUTO_SESSION,
  type AutoSceneData,
  type AutoSceneState,
} from '../u24/autoSceneSeed';

type Props = {
  readonly theme: 'dark' | 'light';
  readonly count?: 1 | 3;
  readonly isDrawerOpen?: boolean;
  readonly state?: AutoSceneState;
};

type ExtendParams = {
  readonly scene: AutoSceneData;
};

type NotesParams = {
  readonly count: 1 | 3;
};

const RUN_MOUNT_ID = brandId<MountId>({ value: 'mock-run-mount-payments' });

const PLACE: NotePlace = { filePath: 'src/webhooks/retryPolicy.ts', line: 9 };

const ALL_NOTES = resolveNotesFor({
  sessionId: AUTO_SESSION.id,
  places: {
    open: { filePath: 'src/webhooks/idempotency.ts', line: 24 },
    openSecond: PLACE,
    working: PLACE,
    needs: PLACE,
    ready: PLACE,
    failed: PLACE,
    done: { filePath: 'src/webhooks/ledgerLog.ts', line: 41 },
  },
});

const RUN_NOTE_IDS: ReadonlyArray<string> = [NOTE_IDS.open, NOTE_IDS.openSecond, NOTE_IDS.done];

const idsOf = ({ count }: NotesParams): ReadonlyArray<string> => RUN_NOTE_IDS.slice(0, count);

const linkToNotes =
  ({ count }: NotesParams) =>
  ({ scene }: ExtendParams): AutoSceneData => ({
    ...scene,
    agents: scene.agents.map((agent) =>
      agent.id === AUTO_ROOT_ID
        ? {
            ...agent,
            sourceKind: 'comment_run',
            sourceThreadIds: idsOf({ count }).map((noteId) => noteThreadId({ noteId })),
            mountId: RUN_MOUNT_ID,
          }
        : agent,
    ),
  });

const LINK_ONE = linkToNotes({ count: 1 });

const LINK_THREE = linkToNotes({ count: 3 });

export const CommentRunPageScene = ({
  theme,
  count = 3,
  isDrawerOpen = false,
  state = 'working',
}: Props) => {
  useEffect(() => {
    const ids = new Set(idsOf({ count }));
    const mount = (useAppStore.getState().sessionProjectMounts[AUTO_SESSION.id] ?? []).find(
      (candidate) => candidate.mountId === RUN_MOUNT_ID,
    );
    useAppStore.setState((state) => ({
      diffComments: {
        ...state.diffComments,
        [AUTO_SESSION.id]: ALL_NOTES.notes
          .filter((note) => ids.has(note.id))
          .map((note) =>
            mount === undefined
              ? note
              : { ...note, projectId: mount.projectId, branch: mount.branch },
          ),
      },
      sessionResolveQueueItems: {
        ...state.sessionResolveQueueItems,
        [AUTO_SESSION.id]: ALL_NOTES.entries.filter(
          (entry) => entry.thread.diffCommentId != null && ids.has(entry.thread.diffCommentId),
        ),
      },
    }));
    if (!isDrawerOpen) {
      return;
    }
    openReviewCommentHere({
      openDrawer: useAppStore.getState().openDrawer,
      sessionId: AUTO_SESSION.id,
      threadId: noteThreadId({ noteId: NOTE_IDS.open }),
    });
  }, [count, isDrawerOpen]);
  return (
    <RunPageScene state={state} theme={theme} isLead extend={count === 1 ? LINK_ONE : LINK_THREE} />
  );
};
