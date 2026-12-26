import type { ResultMergeAsk } from '@goodboy/core/auto';

export const MERGE_ASKED =
  'The user is asked once in the chat whether it merges when its checks pass. Wait for the answer.';

export const MERGE_SAID_NO = 'It does not merge by itself: the user said no for this pull request.';

export const MERGE_WAS_OFF =
  'It does not merge by itself: its auto-merge was turned off after the user said yes.';

export const AUTO_MERGE_ON = 'It merges once reviews and checks pass.';

const MESSAGE = {
  asked: MERGE_ASKED,
  turning_on: MERGE_ASKED,
  on: AUTO_MERGE_ON,
  turning_off: MERGE_SAID_NO,
  declined: MERGE_SAID_NO,
  off: MERGE_WAS_OFF,
  ended: 'It is merged or closed.',
} as const satisfies Readonly<Record<ResultMergeAsk['state'], string>>;

type Params = {
  readonly state: ResultMergeAsk['state'];
};

export const mergeMessageOf = ({ state }: Params): string => MESSAGE[state];
