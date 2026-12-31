import type { LookOffer } from './threadLookTypes';

type Params = {
  readonly offer: LookOffer;
  readonly codeAsk: string | null;
};

export const threadNeedLinesOf = ({ offer, codeAsk }: Params): ReadonlyArray<string> => [
  ...(offer.channelName === null
    ? []
    : [
        '{"from": "channel", "words": "..."}: other threads of this channel with these words, or the newest ones when words is empty',
      ]),
  ...(offer.hasThreads
    ? [
        '{"from": "threads", "words": "..."}: threads of the public channels the person follows, with these words',
      ]
    : []),
  '{"from": "thread", "id": "th1"}: one whole thread, by an id the app gave you',
  ...(offer.trackers.length === 0
    ? []
    : [
        '{"from": "tasks", "words": "..."}: tasks and errors of the trackers, by key or by words',
        '{"from": "task", "id": "t1"}: one task or error in full, by an id the app gave you',
      ]),
  ...(offer.hasMeetings
    ? [
        '{"from": "meetings", "words": "..."}: the meetings of the person with these words, or the newest ones when words is empty',
        '{"from": "report", "id": "mt1"}: the report of one meeting',
        `{"from": "said", "id": "mt1", "words": "..."}: what was said in one meeting about these words, when its report doesn't say it`,
      ]
    : []),
  ...(offer.projects.length === 0 || codeAsk === null
    ? []
    : [
        `{"from": "code", "look": "..."}: an agent reads the code of the projects. look tells it, ${codeAsk}`,
      ]),
];
