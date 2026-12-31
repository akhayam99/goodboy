import { formatError } from '@goodboy/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppStore } from '../../../../store';
import type { TeamWayOffer } from '../../../../store/slices/team/state';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import { mailReaderOf } from '../../../mail/work/mailReaderOf';
import type { MailReaderListener, MailRunListener } from '../../../mail/work/mailWorkTypes';
import { refusedReadersOf } from '../../../voice/privateReads/refusedReadersOf';
import { isSamePerson } from '../../look/isSamePerson';
import { newestTsOf } from '../../rows/newestTsOf';
import { learnTeamWay } from '../../way/learnTeamWay';
import { MIN_OWN_MESSAGES } from '../../way/MIN_OWN_MESSAGES';
import { noteWayAsked } from '../../way/noteWayAsked';
import { ownFeedOf } from '../../way/ownFeedOf';
import { ownMessagesOf } from '../../way/ownMessagesOf';
import { wayOfPerson } from '../../way/wayOfPerson';
import { cancelThreadRead } from '../../work/cancelThreadRead';
import { draftThreadReply } from '../../work/draftThreadReply';
import type { TeamThreadText } from '../../work/teamChatTypes';

type DraftRun = { runId: string | null };

type GoalParams = {
  readonly goal: string | null;
  readonly turnId: string | null;
  readonly isLearning?: boolean;
};

type RunParams = GoalParams & { readonly run: DraftRun };

type ReadsParams = {
  readonly what: 'your messages' | 'the thread';
};

type OfferParams = Pick<GoalParams, 'goal' | 'turnId'> & {
  readonly isAsked: boolean;
};

type ThreadDraft = {
  readonly line: string | null;
  readonly error: string | null;
  readonly write: (params: GoalParams) => void;
  readonly stop: () => void;
};

const WAY_CHANGED = 'How you write changed during the draft, so it was left out. Try again.';
const PERSON_CHANGED = 'Slack was connected again during the draft, so it was left out. Try again.';
const WAY_NOT_READ =
  "The note on how you write couldn't be read again, so the draft was left out. Try again.";

export const useThreadDraft = ({ ...text }: TeamThreadText): ThreadDraft => {
  const { workspaceId, thread } = text;
  const [line, setLine] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = useRef<DraftRun | null>(null);

  const stop = useCallback((): void => {
    setError(null);
    const stopped = running.current;
    if (stopped === null) {
      return;
    }
    running.current = null;
    setLine(null);
    void cancelThreadRead({ runId: stopped.runId });
  }, []);

  useEffect(() => stop, [stop]);

  const wayOfferOf = ({ goal, turnId, isAsked }: OfferParams): TeamWayOffer | null => {
    if (isAsked || goal !== null) {
      return null;
    }
    const count = ownMessagesOf({ state: useAppStore.getState(), workspaceId }).length;
    return count < MIN_OWN_MESSAGES ? null : { turnId, count };
  };

  const draftOnce = async ({
    run,
    goal,
    turnId,
    isLearning = false,
  }: RunParams): Promise<string | null> => {
    const isStopped = (): boolean => running.current !== run;
    const place = { workspaceId, ...thread };
    const key = teamThreadKeyOf(place);
    const state = useAppStore.getState();
    const { loadSetting, teamChats, teamReplies, putTeamDraft } = state;
    const person = ownFeedOf({ state, workspaceId })?.person;
    const over = teamReplies[key]?.text ?? '';
    const readsOf =
      ({ what }: ReadsParams): MailReaderListener =>
      ({ label }) => {
        if (!isStopped()) {
          setLine(`${label} is reading ${what}`);
        }
      };
    const onRun: MailRunListener = ({ runId }) => {
      run.runId = runId;
    };
    try {
      if (isLearning) {
        const learned = await learnTeamWay({
          workspaceId,
          onReader: readsOf({ what: 'your messages' }),
          onRun,
          shouldStop: isStopped,
        });
        if (isStopped()) {
          return null;
        }
        if (!learned.isOk) {
          return learned.message;
        }
      }
      const way = await wayOfPerson({ workspaceId });
      const refused = goal === null ? [] : await refusedReadersOf({ read: 'threads', loadSetting });
      if (isStopped()) {
        return null;
      }
      const heard = teamChats[key] ?? [];
      const turns = heard.filter(({ id }) => turnId === null || id === turnId);
      const drafted = await draftThreadReply({
        ...text,
        turns,
        heard,
        goal,
        isFromAnswer: turnId !== null && turns.length > 0,
        way: way.text,
        refused,
        onReader: readsOf({ what: 'the thread' }),
        onRun,
        shouldStop: isStopped,
      });
      if (isStopped()) {
        return null;
      }
      if (!drafted.isOk) {
        return drafted.message;
      }
      const now = way.text === '' ? way : await wayOfPerson({ workspaceId });
      if (isStopped()) {
        return null;
      }
      const after = ownFeedOf({ state: useAppStore.getState(), workspaceId })?.person ?? null;
      const isStillThem =
        person === undefined ? after === null : isSamePerson({ one: person, other: after });
      if (!isStillThem) {
        return PERSON_CHANGED;
      }
      if (now.text !== way.text) {
        return now.isRead ? WAY_CHANGED : WAY_NOT_READ;
      }
      const { text: written, readBy, sources } = drafted;
      const readToTs = newestTsOf({ times: text.messages.map(({ ts }) => ts) });
      const wayOffer = wayOfferOf({ goal, turnId, isAsked: way.isAsked });
      const draft = { text: written, readBy, sources, readToTs, over, wayOffer };
      if ((await putTeamDraft({ ...place, ...draft })) && wayOffer !== null) {
        await noteWayAsked({ workspaceId });
      }
      return null;
    } catch (cause) {
      return formatError(cause);
    }
  };

  const start = async ({ isLearning = false, ...params }: GoalParams): Promise<void> => {
    if (running.current !== null) {
      return;
    }
    const run: DraftRun = { runId: null };
    running.current = run;
    setError(null);
    const label = params.goal === null ? (mailReaderOf({ workspaceId })?.label ?? null) : null;
    const what = isLearning ? 'your messages' : 'the thread';
    setLine(label === null ? null : `${label} is reading ${what}`);
    const failure = await draftOnce({ run, ...params, isLearning });
    if (running.current !== run) {
      return;
    }
    running.current = null;
    setLine(null);
    setError(failure);
  };

  return {
    line,
    error,
    write: ({ goal, turnId, isLearning = false }) => void start({ goal, turnId, isLearning }),
    stop,
  };
};
