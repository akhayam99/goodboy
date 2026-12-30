import { useRef, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { slackKeyFixOf } from '../slackKeyFixOf';
import { slackRefusalOf } from '../slackRefusalOf';
import type { SlackRefusal } from '../slackRefusalTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly channelId: string;
  readonly threadTs: string;
  readonly isEnabled: boolean;
};

export type SlackReactionPick = {
  readonly messageTs: string;
  readonly name: string;
  readonly isOn: boolean;
};

export type SlackThreadActions = {
  readonly reply: ((text: string) => Promise<void>) | null;
  readonly react: ((pick: SlackReactionPick) => void) | null;
  readonly isWriting: boolean;
  readonly refusal: SlackRefusal | null;
  readonly forgetRefusal: () => void;
};

const IN_FLIGHT = 'Another Slack write is still running. Try again in a moment.';

export const useSlackThreadActions = ({
  workspaceId,
  channelId,
  threadTs,
  isEnabled,
}: Params): SlackThreadActions => {
  const replyToSlackThread = useAppStore((state) => state.replyToSlackThread);
  const addSlackReaction = useAppStore((state) => state.addSlackReaction);
  const removeSlackReaction = useAppStore((state) => state.removeSlackReaction);
  const busyRef = useRef(false);
  const [isWriting, setIsWriting] = useState(false);
  const [refusal, setRefusal] = useState<SlackRefusal | null>(null);

  const reply = async (text: string): Promise<void> => {
    if (busyRef.current) {
      throw new Error(IN_FLIGHT);
    }
    busyRef.current = true;
    setIsWriting(true);
    setRefusal(null);
    try {
      await replyToSlackThread({ workspaceId, channelId, threadTs, text });
    } catch (cause: unknown) {
      const refused = slackRefusalOf({ error: cause, act: 'reply' });
      setRefusal(slackKeyFixOf({ refusal: refused }) === null ? null : refused);
      throw new Error(refused.text, { cause });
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
