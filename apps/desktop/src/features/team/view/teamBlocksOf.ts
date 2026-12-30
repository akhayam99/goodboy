import type { TeamThreadMessage } from '../rows/teamRowTypes';

type Params = {
  readonly messages: ReadonlyArray<TeamThreadMessage>;
  readonly reasonTs: string | null;
  readonly readUpToTs: string | null;
  readonly isWhole: boolean;
  readonly isTalk?: boolean;
};

type JoinedParams = {
  readonly message: TeamThreadMessage;
  readonly previous: TeamThreadMessage | undefined;
};

export type TeamBlock =
  | {
      readonly kind: 'message';
      readonly message: TeamThreadMessage;
      readonly isJoined: boolean;
    }
  | { readonly kind: 'earlier'; readonly key: string; readonly count: number }
  | { readonly kind: 'new' };

const SHORT_THREAD = 8;
const LAST_SHOWN = 3;
const JOINED_WITHIN_S = 300;

const isJoinedTo = ({ message, previous }: JoinedParams): boolean =>
  previous !== undefined &&
  previous.author === message.author &&
  previous.userId === message.userId &&
  previous.robotName === message.robotName &&
  Number(message.ts) - Number(previous.ts) < JOINED_WITHIN_S;

export const teamBlocksOf = ({
  messages,
  reasonTs,
  readUpToTs,
  isWhole,
  isTalk = false,
}: Params): ReadonlyArray<TeamBlock> => {
  const firstNew =
    readUpToTs === null
      ? -1
      : messages.findIndex(
          ({ author, ts }) => (author === 'person' || author === 'robot') && ts > readUpToTs,
        );
  const lastRead = firstNew > 0 ? firstNew : messages.length;
  const shownFrom =
    isWhole || messages.length <= SHORT_THREAD
      ? 0
      : Math.min(lastRead, messages.length - LAST_SHOWN);
  const blocks: TeamBlock[] = [];
  let hidden: TeamThreadMessage[] = [];
  let previous: TeamThreadMessage | undefined;
  const closeHidden = (): void => {
    const [first] = hidden;
    if (first !== undefined) {
      blocks.push({ kind: 'earlier', key: first.ts, count: hidden.length });
      previous = undefined;
    }
    hidden = [];
  };
  messages.forEach((message, index) => {
    if ((index > 0 || isTalk) && index < shownFrom && message.ts !== reasonTs) {
      hidden.push(message);
      return;
    }
    closeHidden();
    if (index > 0 && index === firstNew) {
      blocks.push({ kind: 'new' });
      previous = undefined;
    }
    blocks.push({ kind: 'message', message, isJoined: isJoinedTo({ message, previous }) });
    previous = message;
  });
  return blocks;
};
