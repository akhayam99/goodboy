import { useRef, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { CommandError } from '../../../../shared/lib/invokeCommand';
import { useAppStore } from '../../../../store';
import { slackHasReply } from '../client';
import { isSlackRefusal } from '../isSlackRefusal';
import { slackKeyFixOf } from '../slackKeyFixOf';
import { slackRefusalOf } from '../slackRefusalOf';
import type { SlackRefusal } from '../slackRefusalTypes';
import { slackUnsureOf } from '../slackUnsureOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly channelId: string;
  readonly threadTs: string;
  readonly newestTs: string;
  readonly isEnabled: boolean;
};

type ReplyParams = {
  readonly body: string;
  readonly postId: string;
};

export type SlackReactionPick = {
  readonly messageTs: string;
  readonly name: string;
  readonly isOn: boolean;
};

export type SlackThreadActions = {
  readonly reply: ((params: ReplyParams) => Promise<void>) | null;
  readonly react: ((pick: SlackReactionPick) => void) | null;
  readonly isWriting: boolean;
  readonly refusal: SlackRefusal | null;
  readonly forgetRefusal: () => void;
};

const KEY_FIRST = 'Connect Slack again, then press Retry.';
const IN_FLIGHT = 'Another Slack write is still running. Try again in a moment.';

type LookParams = Parameters<typeof slackHasReply>[0];

const isThere = async (look: LookParams): Promise<boolean> => {
  try {
    return await slackHasReply(look);
  } catch (cause: unknown) {
    throw new CommandError({ kind: 'unconfirmed', message: formatError(cause), cause });
  }
};

export const useSlackThreadActions = ({
  workspaceId,
  channelId,
  threadTs,
  newestTs,
  isEnabled,
}: Params): SlackThreadActions => {
  const replyToSlackThread = useAppStore((state) => state.replyToSlackThread);
  const refreshSlackThread = useAppStore((state) => state.refreshSlackThread);
  const addSlackReaction = useAppStore((state) => state.addSlackReaction);
  const removeSlackReaction = useAppStore((state) => state.removeSlackReaction);
  const busyRef = useRef(false);
  const unsureRef = useRef(new Map<string, string>());
  const [isWriting, setIsWriting] = useState(false);
  const [refusal, setRefusal] = useState<SlackRefusal | null>(null);

  const reply = async ({ body: text, postId }: ReplyParams): Promise<void> => {
    if (busyRef.current) {
      throw new Error(IN_FLIGHT);
    }
    busyRef.current = true;
    setIsWriting(true);
    setRefusal(null);
    const place = { workspaceId, channelId, threadTs };
    const sinceTs = unsureRef.current.get(postId);
    try {
      if (sinceTs !== undefined && (await isThere({ ...place, sinceTs, texts: [text] }))) {
        unsureRef.current.delete(postId);
        await refreshSlackThread(place, { force: true });
        return;
      }
      await replyToSlackThread({ ...place, text });
      unsureRef.current.delete(postId);
    } catch (cause: unknown) {
      if (!isSlackRefusal({ error: cause })) {
        unsureRef.current.set(postId, sinceTs ?? newestTs);
        throw new Error(slackUnsureOf({ error: cause }).text, { cause });
      }
      const refused = slackRefusalOf({ error: cause, act: 'reply' });
      const isKeyRefused = slackKeyFixOf({ refusal: refused }) !== null;
      setRefusal(isKeyRefused ? refused : null);
      throw new Error(isKeyRefused ? KEY_FIRST : refused.text, { cause });
    } finally {
      busyRef.current = false;
      setIsWriting(false);
    }
  };

  const react = ({ messageTs, name, isOn }: SlackReactionPick): void => {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setIsWriting(true);
    setRefusal(null);
    void (async () => {
      try {
        const write = isOn ? addSlackReaction : removeSlackReaction;
        await write({ workspaceId, channelId, threadTs, messageTs, name });
      } catch (reactionError: unknown) {
        setRefusal(slackRefusalOf({ error: reactionError, act: 'react' }));
      } finally {
        busyRef.current = false;
        setIsWriting(false);
      }
    })();
  };

  return {
    reply: isEnabled ? reply : null,
    react: isEnabled ? react : null,
    isWriting,
    refusal,
    forgetRefusal: () => setRefusal(null),
  };
};
