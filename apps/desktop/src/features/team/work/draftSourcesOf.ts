import { joinNouns } from '../../auto/joinNouns';
import { lookNameOf } from '../view/lookNameOf';
import { HERE_KEY } from './HERE_KEY';
import type { TeamChatTurn } from './teamChatTypes';
import type { LookSource } from './threadLookTypes';

type TurnsParams = { readonly turns: ReadonlyArray<TeamChatTurn> };

type Params = TurnsParams & {
  readonly cover: string | null;
  readonly isTalk: boolean;
  readonly hasGoal: boolean;
  readonly hasWay: boolean;
};

const lookedNounsOf = ({ turns }: TurnsParams): ReadonlyArray<string> => {
  const reads = new Map<string, LookSource['read']>();
  turns
    .flatMap(({ sources }) => sources)
    .filter(({ key, read }) => key !== HERE_KEY && read !== 'none')
    .forEach(({ label, read }) => reads.set(label, reads.get(label) === 'part' ? 'part' : read));
  return [...reads].map(([label, read]) => {
    const { before, short } = lookNameOf({ label, read });
    return `${before}${short}`;
  });
};

export const draftSourcesOf = ({ cover, isTalk, turns, hasGoal, hasWay }: Params): string => {
  const told = turns.filter(({ hasMeeting }) => !hasMeeting);
  const looked = lookedNounsOf({ turns: told });
  const isAsked = hasGoal || (turns.length > 0 && looked.length === 0);
  return joinNouns({
    nouns: [
      cover ?? (isTalk ? 'these messages' : 'this thread'),
      ...(isAsked ? ['what you asked'] : []),
      ...looked,
      ...(told.some(({ check }) => check?.found != null) ? ['your code'] : []),
      ...(hasWay ? ['how you write'] : []),
    ],
  });
};
