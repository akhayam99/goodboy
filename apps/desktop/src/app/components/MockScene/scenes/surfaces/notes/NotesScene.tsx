import { useEffect, useState } from 'react';
import { brandId, type ReminderId } from '@goodboy/types';
import { NO_NOTE_CHOICE } from '../../../../../../features/capture/noteChoice';
import { StageBoard } from '../../../../../../features/workspace/components/StageBoard';
import { useAppStore, useSessions } from '../../../../../../store';
import { useSceneClicks } from '../../audit/useSceneClicks';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import { StudioFrame } from '../../StudioFrame';
import { installNotesScene, type NotesSceneCase } from './notesSceneSeed';

type Props = {
  readonly kind: NotesSceneCase;
  readonly text?: string;
  readonly entryId?: string;
  readonly press?: ReadonlyArray<string>;
};

const CLICK_MS = 300;
const NO_PRESS: ReadonlyArray<string> = [];

export const NotesScene = ({ kind, text = '', entryId, press = NO_PRESS }: Props) => {
  const [isReady, setIsReady] = useState(false);
  const sessions = useSessions();

  useEffect(() => {
    installNotesScene({ kind });
    seedBoardScene();
    const store = useAppStore.getState();
    useAppStore.setState({ currentWorkspaceId: WORKSPACE_ID });
    store.setNoteDraft({
      workspaceId: WORKSPACE_ID,
      draft: text === '' ? null : { text, choice: NO_NOTE_CHOICE, savedAt: Date.now() },
    });
    store.openNotes({
      entryId: entryId === undefined ? null : brandId<ReminderId>({ value: entryId }),
    });
    setIsReady(true);
  }, [kind, text, entryId]);

  useSceneClicks({
    isReady,
    labels: press,
    selector: '[role="dialog"] button',
    match: 'prefix',
    intervalMs: CLICK_MS,
  });

  if (!isReady) {
    return null;
  }
  return (
    <StudioFrame
      target={{ place: null, tool: null }}
      columnPlace="board"
      main={<StageBoard workspaceId={WORKSPACE_ID} sessions={sessions} />}
    />
  );
};
