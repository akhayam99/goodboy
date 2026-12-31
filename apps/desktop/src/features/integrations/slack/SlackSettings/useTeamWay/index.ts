import type { SlackIntegrationBinding, WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '../../../../../shared/components/Toast';
import { undoable } from '../../../../../shared/utils/undoable';
import { useAppStore } from '../../../../../store';
import { mailReaderOf } from '../../../../mail/work/mailReaderOf';
import { teamReadingOf } from '../../../../team/rows/teamReadingOf';
import { learnTeamWay } from '../../../../team/way/learnTeamWay';
import { ownFeedOf } from '../../../../team/way/ownFeedOf';
import { ownMessagesOf } from '../../../../team/way/ownMessagesOf';
import { teamWayKeyOf } from '../../../../team/way/teamWayKeyOf';
import { teamWayOf } from '../../../../team/way/teamWayOf';
import { wayPersonOf } from '../../../../team/way/wayPersonOf';
import { writeTeamWay } from '../../../../team/way/writeTeamWay';
import { cancelThreadRead } from '../../../../team/work/cancelThreadRead';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly slack: SlackIntegrationBinding;
};

type LearnRun = { runId: string | null };

type WayRead = {
  readonly key: string;
  readonly raw: string | null;
  readonly held: string | null;
};

type ChangedParams = {
  readonly message: string;
  readonly before: string | null;
  readonly value: string;
};

type TextParams = {
  readonly text: string;
};

type TeamWayState = {
  readonly text: string | null;
  readonly count: number;
  readonly readerLabel: string | null;
  readonly isReading: boolean;
  readonly learningBy: string | null;
  readonly error: string | null;
  readonly learn: () => void;
  readonly stop: () => void;
  readonly save: (params: TextParams) => void;
  readonly forget: () => void;
};

export const useTeamWay = ({ workspaceId, slack }: Params): TeamWayState => {
  const { showToast } = useToast();
  const feed = useAppStore((state) => ownFeedOf({ state, workspaceId }));
  const key = useAppStore((state) => {
    const person = wayPersonOf({ state, workspaceId });
    return person === null ? null : teamWayKeyOf({ person });
  });
  const held = useAppStore((state) => (key === null ? null : (state.settings[key] ?? null)));
  const readerLabel = useAppStore(() => mailReaderOf({ workspaceId })?.label ?? null);
  const loadSetting = useAppStore((state) => state.loadSetting);
  const [read, setRead] = useState<WayRead | null>(null);
  const [learningBy, setLearningBy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = useRef<LearnRun | null>(null);

  useEffect(() => {
    if (key === null) {
      return;
    }
    let isCurrent = true;
    setError(null);
    loadSetting(key).then(
      (raw) => {
        if (isCurrent) {
          setRead({ key, raw, held: useAppStore.getState().settings[key] ?? null });
        }
      },
      (cause: unknown) => {
        if (isCurrent) {
          setError(formatError(cause));
        }
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [key, loadSetting]);

  const count = useMemo(
    () =>
      feed === null
        ? 0
        : ownMessagesOf({
            state: {
              teamFeeds: { [workspaceId]: feed },
              workspaceIntegrations: { [workspaceId]: [slack] },
            },
            workspaceId,
          }).length,
    [feed, slack, workspaceId],
  );

  const stop = useCallback((): void => {
    const stopped = running.current;
    if (stopped === null) {
      return;
    }
    running.current = null;
    setLearningBy(null);
    void cancelThreadRead({ runId: stopped.runId });
  }, []);

  useEffect(() => stop, [stop, key]);

  const offerUndo = ({ message, before, value }: ChangedParams): void => {
    if (key === null || before === null || teamWayOf({ raw: before })?.text === '') {
      return;
    }
    undoable({
      showToast,
      message,
      undo: () => useAppStore.getState().swapSetting({ key, expected: value, value: before }),
    });
  };

  const learnOnce = async (): Promise<void> => {
    if (running.current !== null) {
      return;
    }
    const run: LearnRun = { runId: null };
    const isStopped = (): boolean => running.current !== run;
    running.current = run;
    setError(null);
    setLearningBy(mailReaderOf({ workspaceId })?.label ?? null);
    try {
      const learned = await learnTeamWay({
        workspaceId,
        onReader: ({ label }) => {
          if (!isStopped()) {
            setLearningBy(label);
          }
        },
        onRun: ({ runId }) => {
          run.runId = runId;
        },
        shouldStop: isStopped,
      });
      if (isStopped()) {
        return;
      }
      if (!learned.isOk) {
        setError(learned.message);
        return;
      }
      offerUndo({ message: 'Learned how you write', ...learned });
    } catch (cause) {
      if (!isStopped()) {
        setError(formatError(cause));
      }
    } finally {
      if (!isStopped()) {
        running.current = null;
        setLearningBy(null);
      }
    }
  };

  const write = async ({ text }: TextParams): Promise<void> => {
    if (key === null) {
      return;
    }
    setError(null);
    try {
      const written = await writeTeamWay({ key, text });
      if (teamWayOf({ raw: written.value })?.text === '') {
        offerUndo({ message: 'Deleted how you write', ...written });
      }
    } catch (cause) {
      setError(formatError(cause));
    }
  };

  const raw = held === read?.held ? read.raw : held;
  return {
    text: key !== null && read?.key === key ? (teamWayOf({ raw })?.text ?? '') : null,
    count,
    readerLabel,
    isReading: feed === null || !teamReadingOf({ channels: feed.channels }).isOver,
    learningBy,
    error,
    learn: () => void learnOnce(),
    stop,
    save: ({ text }) => void write({ text }),
    forget: () => void write({ text: '' }),
  };
};
