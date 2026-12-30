import { useRef, useState } from 'react';
import type { IntegrationDraft } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { openLinkOrThrow } from '../../../../open/openLinkOrThrow';
import { slackGetPermalink } from '../../client';
import { isSlackRefusal } from '../../isSlackRefusal';
import type { SlackSendOutcome } from '../../sendSlackDraft';
import { slackDraftTargetOf } from '../../slackDraftTargetOf';
import { slackRefusalOf } from '../../slackRefusalOf';
import type { SlackRefusal } from '../../slackRefusalTypes';

const ALREADY_ANSWERED = 'Already answered.';

type Press = 'send' | 'discard' | 'open';

type Params = {
  readonly draft: IntegrationDraft;
};

type SendParams = {
  readonly body: string;
};

type OutcomeParams = Params & {
  readonly outcome: SlackSendOutcome;
};

type RunParams = {
  readonly press: Press;
  readonly task: () => Promise<void>;
};

export type SlackDraftAnswer = {
  readonly press: Press | null;
  readonly isTaken: boolean;
  readonly refusal: SlackRefusal | null;
  readonly note: string | null;
  readonly send: (params: SendParams) => Promise<void>;
  readonly discard: () => Promise<void>;
  readonly openInSlack: () => Promise<void>;
  readonly forgetRefusal: () => void;
};

const draftRefusalOf = ({ draft, outcome }: OutcomeParams): SlackRefusal | null => {
  if (outcome.kind === 'sent' || outcome.kind === 'taken') {
    return null;
  }
  const { error } = outcome;
  if (outcome.kind === 'unknown' && !isSlackRefusal({ error })) {
    return null;
  }
  return slackRefusalOf({ error, act: draft.verb === 'reaction-add' ? 'react' : 'reply' });
};

export const useSlackDraftAnswer = ({ draft }: Params): SlackDraftAnswer => {
  const sendSessionSlackDraft = useAppStore((state) => state.sendSessionSlackDraft);
  const discardSessionSlackDraft = useAppStore((state) => state.discardSessionSlackDraft);
  const isBusyRef = useRef(false);
  const [press, setPress] = useState<Press | null>(null);
  const [refusal, setRefusal] = useState<SlackRefusal | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [takenAt, setTakenAt] = useState<string | null>(null);
  const isTaken = takenAt === draft.updatedAt;

  const run = async ({ press: next, task }: RunParams): Promise<void> => {
    if (isBusyRef.current) {
      return;
    }
    isBusyRef.current = true;
    setPress(next);
    setReason(null);
    setRefusal(null);
    try {
      await task();
    } finally {
      isBusyRef.current = false;
      setPress(null);
    }
  };

  const send = ({ body }: SendParams): Promise<void> =>
    run({
      press: 'send',
      task: async () => {
        const outcome = await sendSessionSlackDraft({ draft, body });
        if (outcome.kind === 'taken') {
          setTakenAt(draft.updatedAt);
          return;
        }
        setRefusal(draftRefusalOf({ draft, outcome }));
      },
    });

  const discard = (): Promise<void> =>
    run({
      press: 'discard',
      task: async () => {
        try {
          const isDiscarded = await discardSessionSlackDraft({ draft });
          if (!isDiscarded) {
            setTakenAt(draft.updatedAt);
          }
        } catch (error: unknown) {
          console.error('discarding a Slack draft failed', error);
          setReason("Couldn't discard it. Try again.");
        }
      },
    });

  const openInSlack = (): Promise<void> =>
    run({
      press: 'open',
      task: async () => {
        const target = slackDraftTargetOf({ draft });
        if (target === null) {
          return;
        }
        const { workspaceId } = draft;
        const { channelId } = target;
        const messageTs = target.kind === 'reply' ? target.threadTs : target.messageTs;
        try {
          const url = await slackGetPermalink({ workspaceId, channelId, messageTs });
          await openLinkOrThrow({ url, sessionId: null, place: 'outside' });
        } catch (error: unknown) {
          console.warn('opening a Slack thread failed', error);
          setReason("Couldn't open Slack. Try again.");
        }
      },
    });

  return {
    press,
    isTaken,
    refusal,
    note: isTaken ? ALREADY_ANSWERED : reason,
    send,
    discard,
    openInSlack,
    forgetRefusal: () => setRefusal(null),
  };
};
