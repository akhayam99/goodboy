import type { UnlistenFn } from '@tauri-apps/api/event';
import { isTauriRuntime } from '../../../shared/lib/isTauriRuntime';
import { firstWorkspacePaint } from '../../../store/slices/boot/firstWorkspacePaint';
import { waitForIdle } from '../../../store/slices/search-index/scheduleIdle';
import { useAppStore } from '../../../store/store';
import { isMainWindow } from '../../workspace/window';
import { loadAskTranscripts } from './loadAskTranscripts';
import { loadChatLists } from './loadChatLists';

export const SESSION_READS_DEBOUNCE_MS = 400;
export const SESSION_READS_RETRY_MS = 2_000;
export const SESSION_READS_MAX_TRIES = 5;

type ScheduleParams = {
  readonly afterMs: number;
};

export const startSessionReads = async (): Promise<UnlistenFn> => {
  if (!isTauriRuntime() || !isMainWindow()) {
    return () => undefined;
  }
  let timer: ReturnType<typeof setTimeout> | null = null;
  let tries = 0;
  let isStopped = false;

  const schedule = ({ afterMs }: ScheduleParams): void => {
    if (timer !== null || isStopped) {
      return;
    }
    timer = setTimeout(() => {
      timer = null;
      void read();
    }, afterMs);
  };

  const read = async (): Promise<void> => {
    const state = useAppStore.getState();
    loadChatLists({ state });
    loadAskTranscripts({ state });
    try {
      await state.loadDocumentsOfSessions();
      await state.loadAnswersOfSessions();
      tries = 0;
    } catch (error) {
      console.error('[sessions] background read failed', error);
      tries += 1;
      if (tries < SESSION_READS_MAX_TRIES) {
        schedule({ afterMs: SESSION_READS_RETRY_MS * 2 ** (tries - 1) });
      }
    }
  };

  const unsubscribe = useAppStore.subscribe((now, before) => {
    if (
      now.sessions !== before.sessions ||
      now.workspaces !== before.workspaces ||
      now.sessionPhaseRuns !== before.sessionPhaseRuns ||
      now.agentTurnState !== before.agentTurnState ||
      now.autoTreeViews !== before.autoTreeViews
    ) {
      schedule({ afterMs: SESSION_READS_DEBOUNCE_MS });
    }
  });
  void firstWorkspacePaint
    .wait()
    .then(waitForIdle)
    .then(() => schedule({ afterMs: 0 }));

  return () => {
    isStopped = true;
    unsubscribe();
    if (timer !== null) {
      clearTimeout(timer);
    }
  };
};
