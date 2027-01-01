import type { SessionDecision } from '@goodboy/types';
import { seenInOf } from './seenInOf';
import type { OutsideText } from './types';

type Params = {
  readonly decisions: ReadonlyArray<SessionDecision>;
  readonly texts: ReadonlyArray<OutsideText>;
};

export type DecidedVoices = {
  readonly own: ReadonlyArray<SessionDecision>;
  readonly noted: ReadonlyArray<SessionDecision>;
};

export const decidedVoicesOf = ({ decisions, texts }: Params): DecidedVoices => {
  const active = decisions.filter((decision) => decision.status === 'active');
  return {
    own: active.filter((decision) => decision.author === 'user'),
    noted: active
      .filter((decision) => decision.author !== 'user')
      .map((decision) => {
        const source = seenInOf({ text: decision.text, texts });
        return source === null
          ? decision
          : { ...decision, text: `${decision.text} [seen in ${source}]` };
      }),
  };
};
