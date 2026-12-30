import { formatError } from '@goodboy/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppStore } from '../../../../store';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import { mailReaderOf } from '../../../mail/work/mailReaderOf';
import { refusedReadersOf } from '../../../voice/privateReads/refusedReadersOf';
import { newestTsOf } from '../../rows/newestTsOf';
import { cancelThreadRead } from '../../work/cancelThreadRead';
import { draftThreadReply } from '../../work/draftThreadReply';
import type { TeamThreadText } from '../../work/teamChatTypes';

type Params = TeamThreadText & {
  readonly onDrafted: () => void;
};

type DraftRun = { runId: string | null };

type GoalParams = { readonly goal: string | null };

type RunParams = GoalParams & { readonly run: DraftRun };

type ThreadDraft = {
  readonly readerLabel: string | null;
  readonly error: string | null;
  readonly write: (params: GoalParams) => void;
  readonly stop: () => void;
};

export const useThreadDraft = ({ onDrafted, ...text }: Params): ThreadDraft => {
  const { workspaceId, thread } = text;
  const [readerLabel, setReaderLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = useRef<DraftRun | null>(null);

  const stop = useCallback((): void => {
    const stopped = running.current;
    if (stopped === null) {
      return;
    }
    running.current = null;
    setReaderLabel(null);
    void cancelThreadRead({ runId: stopped.runId });
  }, []);

  useEffect(() => stop, [stop]);

  const draftOnce = async ({ run, goal }: RunParams): Promise<string | null> => {
    const isStopped = (): boolean => running.current !== run;
    const place = { workspaceId, ...thread };
    const key = teamThreadKeyOf(place);
    const { loadSetting, teamChats, teamReplies, putTeamDraft } = useAppStore.getState();
    const over = teamReplies[key]?.text ?? '';
    try {
      const refused = goal === null ? [] : await refusedReadersOf({ read: 'threads', loadSetting });
      if (isStopped()) {
        return null;
      }
      const drafted = await draftThreadReply({
        ...text,
        turns: teamChats[key] ?? [],
        goal,
        refused,
        onReader: ({ label }) => {
          if (!isStopped()) {
            setReaderLabel(label);
          }
        },
        onRun: ({ runId }) => {
          run.runId = runId;
        },
        shouldStop: isStopped,
      });
      if (isStopped()) {
        return null;
      }
      if (!drafted.isOk) {
        return drafted.message;
      }
      const { text: written, readBy, sources } = drafted;
      const readToTs = newestTsOf({ times: text.messages.map(({ ts }) => ts) });
      if (putTeamDraft({ ...place, text: written, readBy, sources, readToTs, over })) {
        onDrafted();
      }
      return null;
    } catch (cause) {
      return formatError(cause);
    }
  };

  const start = async ({ goal }: GoalParams): Promise<void> => {
    if (running.current !== null) {
      return;
    }
    const run: DraftRun = { runId: null };
    running.current = run;
    setError(null);
    setReaderLabel(goal === null ? (mailReaderOf({ workspaceId })?.label ?? null) : null);
    const failure = await draftOnce({ run, goal });
    if (running.current !== run) {
      return;
    }
    running.current = null;
    setReaderLabel(null);
    setError(failure);
  };

  return { readerLabel, error, write: ({ goal }) => void start({ goal }), stop };
};
